'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';
import PostAuctionStatusTracker from '@/app/components/PostAuctionStatusTracker';
import AdminChatPanel from '@/app/components/AdminDispute/AdminChatPanel';
import DisputeStatusPanel from '@/app/components/AdminDispute/DisputeStatusPanel';
import ReturnTrackingPanel from '@/app/components/AdminDispute/ReturnTrackingPanel';

interface PostAuction {
  _id: string;
  auction: {
    _id: string;
    bakugan: {
      name: string;
      image?: string;
    };
    currentPrice?: number;
  };
  buyer: {
    _id: string;
    name: string;
    email: string;
  };
  seller: {
    _id: string;
    name: string;
    email: string;
  };
  status: string;
  paymentConfirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  trackingNumber?: string;
  packagingVideoUrl?: string;
  packagingVideoUploadedAt?: string;
  disputeReason?: string;
  disputeEvidence?: Array<{
    type: string;
    url: string;
    description?: string;
    uploadedAt: string;
  }>;
  disputeCreatedAt?: string;
  disputeResolvedAt?: string;
  disputeResolvedBy?: {
    _id: string;
    name: string;
    email: string;
  };
  disputeResolution?: string;
  platformFeeDeducted?: boolean;
  platformFeeAmount?: number;
  sellerPayoutAmount?: number;
  sellerPayoutAt?: string;
  messages: Array<{
    _id: string;
    sender: {
      _id: string;
      name: string;
      email: string;
    };
    message: string;
    timestamp: string;
    isRead: boolean;
    isAdmin?: boolean;
  }>;
  createdAt: string;
}

const statusLabels = {
  payment_pending: 'Pending Payment',
  payment_confirmed: 'Payment Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  completed: 'Completed',
  disputed: 'Disputed',
  cancelled: 'Cancelled'
};

const statusColors = {
  payment_pending: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  payment_confirmed: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  shipped: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  delivered: 'bg-green-500/20 text-green-300 border-green-500/30',
  completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  disputed: 'bg-red-500/20 text-red-300 border-red-500/30',
  cancelled: 'bg-gray-500/20 text-gray-300 border-gray-500/30'
};

export default function AdminPostAuctionDetailPage() {
  const { data: session } = useSession();
  const params = useParams();
  const router = useRouter();
  const [postAuction, setPostAuction] = useState<PostAuction | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolution, setResolution] = useState('');
  const [decision, setDecision] = useState('');
  const [partialRefundAmount, setPartialRefundAmount] = useState('');
  const [refundType, setRefundType] = useState('amount'); // 'amount' or 'percentage'

  useEffect(() => {
    if (params.id) {
      fetchPostAuction();
    }
  }, [params.id]);

  const fetchPostAuction = async () => {
    try {
      const response = await fetch(`/api/admin/post-auction/${params.id}`);
      const data = await response.json();

      if (response.ok) {
        setPostAuction(data.postAuction);
      } else {
        console.error('Error fetching post-auction:', data.error);
      }
    } catch (error) {
      console.error('Error fetching post-auction:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveDispute = async () => {
    if (!resolution.trim() || !decision) return;

    // Validate partial refund amount if needed
    if (decision === 'partial_refund') {
      if (!partialRefundAmount || parseFloat(partialRefundAmount) <= 0) {
        alert('Please enter a valid refund amount');
        return;
      }

      const auctionPrice = postAuction?.auction?.currentPrice || 0;
      let refundAmount = 0;

      if (refundType === 'percentage') {
        const percentage = parseFloat(partialRefundAmount);
        if (percentage <= 0 || percentage >= 100) {
          alert('Percentage must be between 0 and 100');
          return;
        }
        refundAmount = Math.round((auctionPrice * percentage) / 100);
      } else {
        refundAmount = parseFloat(partialRefundAmount);
        if (refundAmount >= auctionPrice) {
          alert('Refund amount must be less than the auction price');
          return;
        }
      }
    }

    setActionLoading(true);
    try {
      const requestBody: any = {
        action: decision === 'partial_refund' ? 'set_dispute_status' : 'resolve_dispute',
        resolution,
        decision: decision === 'partial_refund' ? decision : decision,
      };

      if (decision === 'partial_refund') {
        const auctionPrice = postAuction?.auction?.currentPrice || 0;
        let refundAmount = 0;

        if (refundType === 'percentage') {
          const percentage = parseFloat(partialRefundAmount);
          refundAmount = Math.round((auctionPrice * percentage) / 100);
        } else {
          refundAmount = parseFloat(partialRefundAmount);
        }

        requestBody.disputeStatus = 'partial_refund';
        requestBody.partialRefundAmount = refundAmount;
      }

      const response = await fetch(`/api/admin/post-auction/${params.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (response.ok) {
        setPostAuction(data.postAuction);
        setShowResolveModal(false);
        setResolution('');
        setDecision('');
        setPartialRefundAmount('');
        setRefundType('amount');
        alert('Dispute resolved successfully');
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (error) {
      console.error('Error resolving dispute:', error);
      alert('An error occurred while resolving dispute');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendAdminMessage = async (message: string) => {
    try {
      const response = await fetch(`/api/admin/post-auction/${params.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'send_message',
          message,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Refresh the post-auction data to get updated messages
        await fetchPostAuction();
      } else {
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending admin message:', error);
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-700/50 rounded w-1/3 mb-6"></div>
            <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
              <div className="h-4 bg-gray-700/50 rounded w-3/4 mb-4"></div>
              <div className="h-4 bg-gray-700/50 rounded w-1/2 mb-4"></div>
              <div className="h-32 bg-gray-700/50 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!postAuction) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-8 text-center">
            <div className="w-16 h-16 text-red-400 mx-auto mb-4">⚠️</div>
            <h2 className="text-xl font-semibold text-white mb-2">
              Post-Auction Not Found
            </h2>
            <p className="text-gray-400">
              The post-auction record you're looking for was not found
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="text-blue-400 hover:text-blue-300 mb-4 flex items-center gap-2 transition-colors group"
          >
            <span className="group-hover:-translate-x-1 transition-transform">←</span>
            Back to Post-Auction Management
          </button>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Post-Auction Details (Admin)
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Admin Chat Panel */}
            <AdminChatPanel
              messages={postAuction.messages.map(msg => ({
                ...msg,
                isAdmin: msg.isAdmin || false
              }))}
              onSendMessage={handleSendAdminMessage}
              loading={loading}
            />
            {/* Product Info Card */}
            <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
              <div className="flex items-center gap-4 mb-6">
                {postAuction.auction?.bakugan?.image && (
                  <div className="relative">
                    <img
                      src={postAuction.auction.bakugan.image}
                      alt={postAuction.auction.bakugan.name}
                      className="w-20 h-20 object-cover rounded-xl border-2 border-blue-500/30"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-xl"></div>
                  </div>
                )}
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-white mb-2">
                    {postAuction.auction?.bakugan?.name || 'Bakugan'}
                  </h2>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-green-400">💰</span>
                    <span className="text-lg font-bold text-green-400">
                      ฿{postAuction.auction?.currentPrice?.toLocaleString() || 'N/A'}
                    </span>
                  </div>
                  <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${statusColors[postAuction.status as keyof typeof statusColors]}`}>
                    <span>⏰</span>
                    {statusLabels[postAuction.status as keyof typeof statusLabels]}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-green-400">🛒</span>
                    <span className="text-sm text-gray-400">Buyer</span>
                  </div>
                  <p className="font-medium text-white">{postAuction.buyer.name}</p>
                  <p className="text-sm text-gray-400">{postAuction.buyer.email}</p>
                </div>
                <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-purple-400">🛡️</span>
                    <span className="text-sm text-gray-400">Seller</span>
                  </div>
                  <p className="font-medium text-white">{postAuction.seller.name}</p>
                  <p className="text-sm text-gray-400">{postAuction.seller.email}</p>
                </div>
              </div>
            </div>

            {/* Status Tracker */}
            <PostAuctionStatusTracker
              status={postAuction.status}
              createdAt={postAuction.createdAt}
              paymentConfirmedAt={postAuction.paymentConfirmedAt}
              shippedAt={postAuction.shippedAt}
              deliveredAt={postAuction.deliveredAt}
              completedAt={postAuction.completedAt}
              disputeCreatedAt={postAuction.disputeCreatedAt}
              disputeResolvedAt={postAuction.disputeResolvedAt}
              trackingNumber={postAuction.trackingNumber}
            />

            {/* Packaging Video */}
            {postAuction.packagingVideoUrl && (
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-orange-400">🎥</span>
                  <h3 className="text-lg font-semibold text-white">Packaging Video</h3>
                  {postAuction.packagingVideoUploadedAt && (
                    <span className="text-xs text-gray-500">
                      • {formatDistanceToNow(new Date(postAuction.packagingVideoUploadedAt), { addSuffix: true, locale: enUS })}
                    </span>
                  )}
                </div>
                <div className="bg-gray-600/30 rounded-lg overflow-hidden">
                  <video
                    controls
                    className="w-full max-h-64 object-contain"
                    preload="metadata"
                    onError={(e) => {
                      console.error('Error loading packaging video:', e);
                      const target = e.target as HTMLVideoElement;
                      const parent = target.parentElement;
                      if (parent) {
                        parent.innerHTML = `
                          <div class="w-full h-64 flex flex-col items-center justify-center bg-gray-700/50 rounded-lg">
                            <span class="text-orange-400 text-4xl mb-2">🎥</span>
                            <p class="text-gray-300 text-sm mb-2">Video could not be loaded</p>
                            <a href="${postAuction.packagingVideoUrl}" target="_blank" rel="noopener noreferrer" 
                               class="text-blue-400 hover:text-blue-300 text-sm underline">
                              Open video in new tab
                            </a>
                          </div>
                        `;
                      }
                    }}
                  >
                    <source src={postAuction.packagingVideoUrl} type="video/mp4" />
                    <source src={postAuction.packagingVideoUrl} type="video/webm" />
                    <source src={postAuction.packagingVideoUrl} type="video/ogg" />
                    <div className="w-full h-64 flex flex-col items-center justify-center bg-gray-700/50">
                      <span className="text-orange-400 text-4xl mb-2">🎥</span>
                      <p className="text-gray-300 text-sm mb-2">Your browser does not support the video tag</p>
                      <a 
                        href={postAuction.packagingVideoUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-sm underline"
                      >
                        Open video in new tab
                      </a>
                    </div>
                  </video>
                </div>
              </div>
            )}

            {/* Financial Information */}
            {(postAuction.platformFeeDeducted || postAuction.sellerPayoutAmount) && (
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-green-400">💰</span>
                  <h3 className="text-lg font-semibold text-white">Financial Summary</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                    <p className="text-sm text-gray-400 mb-1">Auction Price</p>
                    <p className="text-lg font-bold text-white">
                      ฿{postAuction.auction?.currentPrice?.toLocaleString() || 'N/A'}
                    </p>
                  </div>
                  {postAuction.platformFeeAmount && (
                    <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                      <p className="text-sm text-gray-400 mb-1">Platform Fee (3%)</p>
                      <p className="text-lg font-bold text-red-400">
                        -฿{postAuction.platformFeeAmount.toLocaleString()}
                      </p>
                    </div>
                  )}
                  {postAuction.sellerPayoutAmount && (
                    <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                      <p className="text-sm text-gray-400 mb-1">Seller Payout</p>
                      <p className="text-lg font-bold text-green-400">
                        ฿{postAuction.sellerPayoutAmount.toLocaleString()}
                      </p>
                      {postAuction.sellerPayoutAt && (
                        <p className="text-xs text-gray-500 mt-1">
                          Paid {formatDistanceToNow(new Date(postAuction.sellerPayoutAt), { addSuffix: true, locale: enUS })}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Dispute Information */}
            {postAuction.status === 'disputed' && (
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-red-400">⚠️</span>
                  <h3 className="text-lg font-semibold text-white">Dispute Details</h3>
                </div>

                {postAuction.disputeReason && (
                  <div className="mb-4">
                    <p className="text-sm text-gray-400 mb-2">Reason:</p>
                    <p className="text-white bg-gray-700/30 rounded-lg p-3 text-sm">
                      {postAuction.disputeReason}
                    </p>
                  </div>
                )}

                {postAuction.disputeEvidence && postAuction.disputeEvidence.length > 0 && (
                  <div className="mb-4">
                    <p className="text-sm text-gray-400 mb-2">Evidence:</p>
                    <div className="space-y-2">
                      {postAuction.disputeEvidence.map((evidence, index) => (
                        <div key={index} className="bg-gray-700/30 rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-blue-400">
                              {evidence.type === 'video' ? '🎥' : evidence.type === 'image' ? '🖼️' : '📄'}
                            </span>
                            <span className="text-sm text-gray-400 capitalize">{evidence.type}</span>
                          </div>
                          {evidence.type === 'video' ? (
                            <div className="relative">
                              <video
                                controls
                                className="w-full max-h-32 object-contain rounded"
                                preload="metadata"
                                onError={(e) => {
                                  console.error('Error loading evidence video:', e);
                                  const target = e.target as HTMLVideoElement;
                                  const parent = target.parentElement;
                                  if (parent) {
                                    parent.innerHTML = `
                                      <div class="w-full h-32 flex flex-col items-center justify-center bg-gray-600/30 rounded">
                                        <span class="text-blue-400 text-2xl mb-1">🎥</span>
                                        <p class="text-gray-300 text-xs mb-1">Video could not be loaded</p>
                                        <a href="${evidence.url}" target="_blank" rel="noopener noreferrer" 
                                           class="text-blue-400 hover:text-blue-300 text-xs underline">
                                          Open in new tab
                                        </a>
                                      </div>
                                    `;
                                  }
                                }}
                              >
                                <source src={evidence.url} type="video/mp4" />
                                <source src={evidence.url} type="video/webm" />
                                <source src={evidence.url} type="video/ogg" />
                                <div className="w-full h-32 flex flex-col items-center justify-center bg-gray-600/30 rounded">
                                  <span className="text-blue-400 text-2xl mb-1">🎥</span>
                                  <p className="text-gray-300 text-xs mb-1">Your browser does not support video</p>
                                  <a 
                                    href={evidence.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-blue-400 hover:text-blue-300 text-xs underline"
                                  >
                                    Open in new tab
                                  </a>
                                </div>
                              </video>
                            </div>
                          ) : evidence.type === 'image' ? (
                            <img
                              src={evidence.url}
                              alt="Evidence"
                              className="w-full max-h-32 object-contain rounded"
                            />
                          ) : (
                            <a
                              href={evidence.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:text-blue-300 text-sm"
                            >
                              View Document
                            </a>
                          )}
                          {evidence.description && (
                            <p className="text-xs text-gray-500 mt-2">{evidence.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setShowResolveModal(true)}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                >
                  <span>⚖️</span>
                  Resolve Dispute
                </button>
              </div>
            )}

            {/* Resolution Information */}
            {postAuction.disputeResolvedAt && postAuction.disputeResolution && (
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-green-400">✅</span>
                  <h3 className="text-lg font-semibold text-white">Resolution</h3>
                </div>
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
                  <p className="text-green-200 text-sm mb-3">{postAuction.disputeResolution}</p>
                  <div className="text-xs text-green-300">
                    {postAuction.disputeResolvedBy && (
                      <p>Resolved by: {postAuction.disputeResolvedBy.name}</p>
                    )}
                    <p>
                      {formatDistanceToNow(new Date(postAuction.disputeResolvedAt), { addSuffix: true, locale: enUS })}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Messages Summary */}
            <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-blue-400">💬</span>
                <h3 className="text-lg font-semibold text-white">Recent Messages</h3>
                <span className="text-xs text-gray-500">• Latest {Math.min(postAuction.messages.length, 3)} messages</span>
              </div>
              <div className="space-y-3">
                {postAuction.messages.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center py-4">No messages</p>
                ) : (
                  postAuction.messages.slice(-3).map((message) => (
                    <div key={message._id} className={`rounded-lg p-3 ${
                      message.isAdmin 
                        ? 'bg-blue-500/20 border border-blue-500/30' 
                        : 'bg-gray-700/30'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        {message.isAdmin && (
                          <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium">
                            Admin
                          </span>
                        )}
                        <span className={`text-sm font-medium ${message.isAdmin ? 'text-blue-300' : 'text-white'}`}>
                          {message.sender.name}
                        </span>
                        <span className="text-xs text-gray-500">
                          {formatDistanceToNow(new Date(message.timestamp), { addSuffix: true, locale: enUS })}
                        </span>
                      </div>
                      <p className={`text-sm ${message.isAdmin ? 'text-blue-100' : 'text-gray-300'}`}>
                        {message.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Resolve Dispute Modal */}
        {showResolveModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-gradient-to-b from-gray-900/95 to-gray-800/95 backdrop-blur-xl rounded-2xl border border-gray-700/50 shadow-[0_0_30px_rgba(59,130,246,0.3)] max-w-md w-full p-6">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">⚖️</span>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">
                  Resolve Dispute
                </h3>
                <p className="text-gray-400 text-sm">
                  Choose how to resolve this dispute
                </p>
              </div>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Decision
                  </label>
                  <select
                    value={decision}
                    onChange={(e) => {
                      setDecision(e.target.value);
                      if (e.target.value !== 'partial_refund') {
                        setPartialRefundAmount('');
                        setRefundType('amount');
                      }
                    }}
                    className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                  >
                    <option value="">Select decision...</option>
                    <option value="approve_buyer">Approve Buyer (Full Refund)</option>
                    <option value="approve_seller">Approve Seller (Pay Seller)</option>
                    <option value="complete_transaction">Complete Transaction (Normal Flow)</option>
                    <option value="partial_refund">Partial Refund</option>
                  </select>
                </div>

                {/* Partial Refund Options */}
                {decision === 'partial_refund' && (
                  <div className="space-y-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-yellow-400">💰</span>
                      <h4 className="text-sm font-medium text-yellow-300">Partial Refund Settings</h4>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Refund Type
                      </label>
                      <select
                        value={refundType}
                        onChange={(e) => {
                          setRefundType(e.target.value);
                          setPartialRefundAmount('');
                        }}
                        className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all duration-200"
                      >
                        <option value="amount">Fixed Amount (฿)</option>
                        <option value="percentage">Percentage (%)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        {refundType === 'percentage' ? 'Refund Percentage' : 'Refund Amount'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={partialRefundAmount}
                          onChange={(e) => setPartialRefundAmount(e.target.value)}
                          placeholder={refundType === 'percentage' ? 'Enter percentage (1-99)' : 'Enter amount in ฿'}
                          min={refundType === 'percentage' ? '1' : '1'}
                          max={refundType === 'percentage' ? '99' : (postAuction?.auction?.currentPrice || 0) - 1}
                          step={refundType === 'percentage' ? '0.1' : '1'}
                          className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all duration-200"
                        />
                        <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm">
                          {refundType === 'percentage' ? '%' : '฿'}
                        </span>
                      </div>
                      {partialRefundAmount && postAuction?.auction?.currentPrice && (
                        <div className="mt-2 text-xs text-gray-400">
                          {refundType === 'percentage' ? (
                            <>
                              Refund: ฿{Math.round((postAuction.auction.currentPrice * parseFloat(partialRefundAmount)) / 100).toLocaleString()} 
                              <span className="mx-2">•</span>
                              Seller gets: ฿{(postAuction.auction.currentPrice - Math.round((postAuction.auction.currentPrice * parseFloat(partialRefundAmount)) / 100)).toLocaleString()}
                            </>
                          ) : (
                            <>
                              Refund: ฿{parseFloat(partialRefundAmount).toLocaleString()} 
                              <span className="mx-2">•</span>
                              Seller gets: ฿{(postAuction.auction.currentPrice - parseFloat(partialRefundAmount)).toLocaleString()}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Resolution Notes
                  </label>
                  <textarea
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    placeholder="Explain the resolution decision..."
                    rows={4}
                    className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowResolveModal(false)}
                  disabled={actionLoading}
                  className="flex-1 bg-gray-600/50 hover:bg-gray-600/70 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResolveDispute}
                  disabled={
                    actionLoading || 
                    !resolution.trim() || 
                    !decision || 
                    (decision === 'partial_refund' && (!partialRefundAmount || parseFloat(partialRefundAmount) <= 0))
                  }
                  className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
                >
                  {actionLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Resolving...
                    </>
                  ) : (
                    <>
                      <span>⚖️</span>
                      {decision === 'partial_refund' ? 'Process Partial Refund' : 'Resolve Dispute'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

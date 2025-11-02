'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';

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
  disputeReason?: string;
  disputeEvidence?: Array<{
    type: 'image' | 'document' | 'video';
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

export default function AdminPostAuctionPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [postAuctions, setPostAuctions] = useState<PostAuction[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('disputed');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });

  useEffect(() => {
    if (session?.user) {
      fetchPostAuctions();
    }
  }, [session, selectedStatus, pagination.page]);

  const fetchPostAuctions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });
      
      if (selectedStatus) {
        params.append('status', selectedStatus);
      }

      const response = await fetch(`/api/admin/post-auction?${params}`);
      const data = await response.json();

      if (response.ok) {
        setPostAuctions(data.postAuctions);
        setPagination(data.pagination);
      } else {
        console.error('Error fetching post auctions:', data.error);
      }
    } catch (error) {
      console.error('Error fetching post auctions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusFilter = (status: string) => {
    setSelectedStatus(status);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  const viewPostAuction = (id: string) => {
    router.push(`/admin/post-auction/${id}`);
  };

  if (loading && postAuctions.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-700/50 rounded w-1/3 mb-6"></div>
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 p-6">
                  <div className="h-4 bg-gray-700/50 rounded w-3/4 mb-4"></div>
                  <div className="h-4 bg-gray-700/50 rounded w-1/2"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-2">
            Post-Auction Management
          </h1>
          <p className="text-gray-400">
            Manage post-auction transactions and resolve disputes
          </p>
        </div>

        {/* Status Filter */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2">
            {[
              { value: '', label: 'All' },
              { value: 'disputed', label: 'Disputed' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'delivered', label: 'Delivered' },
              { value: 'shipped', label: 'Shipped' },
              { value: 'payment_confirmed', label: 'Payment Confirmed' },
              { value: 'payment_pending', label: 'Payment Pending' }
            ].map((status) => (
              <button
                key={status.value}
                onClick={() => handleStatusFilter(status.value)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                  selectedStatus === status.value
                    ? 'bg-blue-600 text-white shadow-lg'
                    : 'bg-gray-700/30 text-gray-300 hover:bg-gray-600/30 border border-gray-600/30'
                }`}
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>

        {/* Post Auctions List */}
        <div className="space-y-4">
          {postAuctions.length === 0 ? (
            <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-8 text-center">
              <div className="w-16 h-16 text-gray-400 mx-auto mb-4">📦</div>
              <h3 className="text-xl font-semibold text-white mb-2">
                No Post-Auctions Found
              </h3>
              <p className="text-gray-400">
                {selectedStatus ? `No post-auctions with status "${statusLabels[selectedStatus as keyof typeof statusLabels] || selectedStatus}" found.` : 'No post-auctions found.'}
              </p>
            </div>
          ) : (
            postAuctions.map((postAuction) => (
              <div
                key={postAuction._id}
                className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6 hover:shadow-[0_0_20px_rgba(59,130,246,0.2)] transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-4">
                    {postAuction.auction?.bakugan?.image && (
                      <img
                        src={postAuction.auction.bakugan.image}
                        alt={postAuction.auction.bakugan.name}
                        className="w-16 h-16 object-cover rounded-xl border-2 border-blue-500/30"
                      />
                    )}
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">
                        {postAuction.auction?.bakugan?.name || 'Bakugan'}
                      </h3>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-green-400">💰</span>
                        <span className="text-green-400 font-medium">
                          ฿{postAuction.auction?.currentPrice?.toLocaleString() || 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span>🛒 {postAuction.buyer.name}</span>
                        <span>🛡️ {postAuction.seller.name}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`px-3 py-1 rounded-full text-xs font-medium border mb-2 ${statusColors[postAuction.status as keyof typeof statusColors]}`}>
                      {statusLabels[postAuction.status as keyof typeof statusLabels]}
                    </div>
                    <p className="text-xs text-gray-500">
                      Created {formatDistanceToNow(new Date(postAuction.createdAt), { addSuffix: true, locale: enUS })}
                    </p>
                  </div>
                </div>

                {/* Dispute Information */}
                {postAuction.status === 'disputed' && postAuction.disputeReason && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-red-400">⚠️</span>
                      <h4 className="font-medium text-red-300">Dispute Reason:</h4>
                    </div>
                    <p className="text-red-200 text-sm mb-2">{postAuction.disputeReason}</p>
                    
                    {/* Dispute Evidence */}
                    {postAuction.disputeEvidence && postAuction.disputeEvidence.length > 0 && (
                      <div className="mt-3">
                        <h5 className="text-red-300 text-sm font-medium mb-2">Evidence:</h5>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {postAuction.disputeEvidence.map((evidence, index) => (
                            <div key={index} className="relative group">
                              {evidence.type === 'image' ? (
                                <img
                                  src={evidence.url}
                                  alt={evidence.description || `Evidence ${index + 1}`}
                                  className="w-full h-20 object-cover rounded-lg border border-red-500/30 cursor-pointer hover:border-red-400/50 transition-colors"
                                  onClick={() => {
                                    const newWindow = window.open(evidence.url, '_blank', 'noopener,noreferrer');
                                    if (!newWindow) {
                                      // Fallback: create a modal or direct link
                                      const link = document.createElement('a');
                                      link.href = evidence.url;
                                      link.target = '_blank';
                                      link.rel = 'noopener noreferrer';
                                      link.click();
                                    }
                                  }}
                                />
                              ) : evidence.type === 'video' ? (
                                <div className="w-full h-20 bg-red-500/20 rounded-lg border border-red-500/30 overflow-hidden">
                                  <video
                                    className="w-full h-full object-cover cursor-pointer hover:opacity-80 transition-opacity"
                                    preload="metadata"
                                    muted
                                    onClick={() => {
                                      const newWindow = window.open(evidence.url, '_blank', 'noopener,noreferrer');
                                      if (!newWindow) {
                                        // Fallback: create a modal or direct link
                                        const link = document.createElement('a');
                                        link.href = evidence.url;
                                        link.target = '_blank';
                                        link.rel = 'noopener noreferrer';
                                        link.click();
                                      }
                                    }}
                                    onError={(e) => {
                                      // Fallback to icon if video fails to load
                                      const target = e.target as HTMLVideoElement;
                                      const parent = target.parentElement;
                                      if (parent) {
                                        parent.innerHTML = `
                                          <div class="w-full h-full flex items-center justify-center cursor-pointer hover:bg-red-400/30 transition-colors">
                                            <span class="text-red-300 text-2xl">🎥</span>
                                          </div>
                                        `;
                                        parent.onclick = () => {
                                          const newWindow = window.open(evidence.url, '_blank', 'noopener,noreferrer');
                                          if (!newWindow) {
                                            const link = document.createElement('a');
                                            link.href = evidence.url;
                                            link.target = '_blank';
                                            link.rel = 'noopener noreferrer';
                                            link.click();
                                          }
                                        };
                                      }
                                    }}
                                  >
                                    <source src={evidence.url} type="video/mp4" />
                                    <source src={evidence.url} type="video/webm" />
                                    <source src={evidence.url} type="video/ogg" />
                                  </video>
                                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div className="bg-black/50 rounded-full p-2">
                                      <span className="text-white text-lg">▶️</span>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div 
                                  className="w-full h-20 bg-red-500/20 rounded-lg border border-red-500/30 flex items-center justify-center cursor-pointer hover:border-red-400/50 transition-colors"
                                  onClick={() => {
                                    const newWindow = window.open(evidence.url, '_blank', 'noopener,noreferrer');
                                    if (!newWindow) {
                                      // Fallback: create a modal or direct link
                                      const link = document.createElement('a');
                                      link.href = evidence.url;
                                      link.target = '_blank';
                                      link.rel = 'noopener noreferrer';
                                      link.click();
                                    }
                                  }}
                                >
                                  <span className="text-red-300 text-2xl">📄</span>
                                </div>
                              )}
                              {evidence.description && (
                                <div className="absolute inset-0 bg-black/80 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2">
                                  <p className="text-white text-xs text-center">{evidence.description}</p>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {postAuction.disputeCreatedAt && (
                      <p className="text-red-300 text-xs mt-2">
                        Disputed {formatDistanceToNow(new Date(postAuction.disputeCreatedAt), { addSuffix: true, locale: enUS })}
                      </p>
                    )}
                  </div>
                )}

                {/* Resolution Information */}
                {postAuction.disputeResolvedAt && postAuction.disputeResolution && (
                  <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-green-400">✅</span>
                      <h4 className="font-medium text-green-300">Resolution:</h4>
                    </div>
                    <p className="text-green-200 text-sm mb-2">{postAuction.disputeResolution}</p>
                    <div className="flex items-center gap-4 text-xs text-green-300">
                      {postAuction.disputeResolvedBy && (
                        <span>Resolved by: {postAuction.disputeResolvedBy.name}</span>
                      )}
                      <span>
                        {formatDistanceToNow(new Date(postAuction.disputeResolvedAt), { addSuffix: true, locale: enUS })}
                      </span>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex justify-end">
                  <button
                    onClick={() => viewPostAuction(postAuction._id)}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-2 shadow-lg"
                  >
                    <span>👁️</span>
                    View Details
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="mt-8 flex justify-center">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="px-4 py-2 rounded-xl bg-gray-700/30 text-gray-300 hover:bg-gray-600/30 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-600/30 transition-all duration-200"
              >
                Previous
              </button>
              
              <div className="flex items-center gap-1">
                {[...Array(pagination.pages)].map((_, i) => {
                  const page = i + 1;
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                        pagination.page === page
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-700/30 text-gray-300 hover:bg-gray-600/30 border border-gray-600/30'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.pages}
                className="px-4 py-2 rounded-xl bg-gray-700/30 text-gray-300 hover:bg-gray-600/30 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-600/30 transition-all duration-200"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="mt-6 text-center text-sm text-gray-400">
          Showing {postAuctions.length} of {pagination.total} post-auctions
        </div>
      </div>
    </div>
  );
}

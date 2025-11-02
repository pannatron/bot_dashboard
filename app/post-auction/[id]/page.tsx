'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { enUS, th } from 'date-fns/locale';
import { getAblyClient } from '@/app/lib/ably';
import PaymentCountdown from '@/app/components/PaymentCountdown';
import PostAuctionStatusTracker from '@/app/components/PostAuctionStatusTracker';

interface PostAuction {
  _id: string;
  auction: {
    _id: string;
    bakugan: {
      name: string;
      image?: string;
    };
    currentPrice?: number;
    deposits?: any[];
    bids?: any[];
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
  paymentDeadline: string;
  paymentConfirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  trackingNumber?: string;
  packagingVideoUrl?: string;
  packagingVideoUploadedAt?: string;
  disputeReason?: string;
  messages: Message[];
  createdAt: string;
}

interface Message {
  _id: string;
  sender: {
    _id: string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
  message: string;
  timestamp: string;
  isRead: boolean;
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

export default function PostAuctionDetailPage() {
  const { data: session } = useSession();
  const params = useParams();
  const router = useRouter();
  const [postAuction, setPostAuction] = useState<PostAuction | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [packagingVideo, setPackagingVideo] = useState<File | null>(null);
  const [packagingVideoUrl, setPackagingVideoUrl] = useState('');
  const [videoUploading, setVideoUploading] = useState(false);
  const [agreeToPolicy, setAgreeToPolicy] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeVideos, setDisputeVideos] = useState<File[]>([]);
  const [disputeVideoUrls, setDisputeVideoUrls] = useState<string[]>([]);
  const [uploadingDispute, setUploadingDispute] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showPaymentConfirm, setShowPaymentConfirm] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<{
    fullPrice: number;
    depositAmount: number;
    paymentAmount: number;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const ablyClientRef = useRef<any>(null);
  const channelRef = useRef<any>(null);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      const messagesContainer = messagesEndRef.current.parentElement;
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    }
  };

  useEffect(() => {
    // Only scroll to bottom if user is near the bottom or if it's a new message from current user
    if (messagesEndRef.current) {
      const messagesContainer = messagesEndRef.current.parentElement;
      if (messagesContainer) {
        const isNearBottom = messagesContainer.scrollTop + messagesContainer.clientHeight >= messagesContainer.scrollHeight - 100;
        const lastMessage = messages[messages.length - 1];
        const isOwnMessage = lastMessage?.sender._id === session?.user?.id;
        
        if (isNearBottom || isOwnMessage) {
          setTimeout(() => scrollToBottom(), 100);
        }
      }
    }
  }, [messages, session?.user?.id]);

  useEffect(() => {
    if (params.id) {
      fetchPostAuction();
      fetchMessages();
    }
  }, [params.id]);

  // Initialize Ably for real-time chat
  useEffect(() => {
    if (!session?.user?.id || !params.id) return;

    const initializeAbly = async () => {
      try {
        const ably = getAblyClient();
        ablyClientRef.current = ably;
        
        // Connect to Ably
        await ably.connection.connect();
        
        const channel = ably.channels.get(`post-auction:${params.id}`);
        channelRef.current = channel;
        
        // Subscribe to new messages
        await channel.subscribe('new-message', (message: any) => {
          const messageData = message.data as Message;
          setMessages(prev => {
            // Avoid duplicates
            if (prev.some(m => m._id === messageData._id)) {
              return prev;
            }
            return [...prev, messageData];
          });
        });

        // Subscribe to status updates
        await channel.subscribe('status-update', (message: any) => {
          const { status, postAuction: updatedPostAuction } = message.data;
          setPostAuction(prev => prev ? { ...prev, status, ...updatedPostAuction } : null);
        });

        console.log('Ably initialized for post-auction:', params.id);
      } catch (error) {
        console.error('Error initializing Ably:', error);
      }
    };

    initializeAbly();

    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
      if (ablyClientRef.current) {
        ablyClientRef.current.close();
      }
    };
  }, [params.id, session?.user?.id]);

  const fetchPostAuction = async () => {
    try {
      const response = await fetch(`/api/post-auction/${params.id}`);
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

  const fetchMessages = async () => {
    try {
      const response = await fetch(`/api/post-auction/${params.id}/messages`);
      const data = await response.json();

      if (response.ok) {
        setMessages(data.messages);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const fetchPaymentDetails = async () => {
    try {
      const response = await fetch(`/api/post-auction/${params.id}`);
      const data = await response.json();

      if (response.ok && data.postAuction) {
        const fullPrice = data.postAuction.auction?.currentPrice;
        
        if (!fullPrice || fullPrice <= 0) {
          console.error('Invalid auction price:', fullPrice);
          alert('Error: Invalid auction price data. Please contact support.');
          return null;
        }
        
        // Find the actual deposit amount paid by this buyer
        let depositAmount = 0;
        const buyerDeposit = data.postAuction.auction.deposits?.find(
          (deposit: any) => deposit.user.toString() === session?.user?.id && deposit.status === 'paid'
        );
        
        if (buyerDeposit) {
          depositAmount = buyerDeposit.amount;
        } else {
          // Fallback: check in bids for depositAmount
          const buyerBid = data.postAuction.auction.bids?.find(
            (bid: any) => bid.user.toString() === session?.user?.id && bid.depositPaid
          );
          if (buyerBid && buyerBid.depositAmount) {
            depositAmount = buyerBid.depositAmount;
          }
        }

        const paymentAmount = fullPrice - depositAmount;
        
        setPaymentDetails({
          fullPrice,
          depositAmount,
          paymentAmount
        });
        
        return { fullPrice, depositAmount, paymentAmount };
      }
    } catch (error) {
      console.error('Error fetching payment details:', error);
    }
    return null;
  };

  const handlePaymentClick = async () => {
    const details = await fetchPaymentDetails();
    if (details) {
      setPaymentDetails(details);
      setShowPaymentConfirm(true);
    }
  };

  const confirmPayment = async () => {
    setShowPaymentConfirm(false);
    await handleAction('confirm_payment');
  };

  const handleAction = async (action: string, additionalData?: any) => {
    try {
      setActionLoading(true);
      const response = await fetch(`/api/post-auction/${params.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          ...additionalData,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setPostAuction(data.postAuction);
        // Reset form fields
        setTrackingNumber('');
        setDisputeReason('');
        
        // Server will handle publishing status updates via Ably
      } else {
        alert(`Error occurred: ${data.error}`);
      }
    } catch (error) {
      console.error('Error performing action:', error);
      alert('An error occurred while processing');
    } finally {
      setActionLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || sending) return;

    setSending(true);
    try {
      const response = await fetch(`/api/post-auction/${params.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: newMessage,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setNewMessage('');
        // Server will handle publishing via Ably, no need to publish from client
      } else {
        alert(`Error occurred: ${data.error}`);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getUserRole = () => {
    if (!session?.user?.id || !postAuction) return null;
    return postAuction.buyer._id === session.user.id ? 'buyer' : 'seller';
  };

  const isPaymentOverdue = () => {
    if (!postAuction) return false;
    return new Date() > new Date(postAuction.paymentDeadline);
  };

  const handleVideoUpload = async (file: File) => {
    if (!file) return null;

    setVideoUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', 'bakugan_videos');
      formData.append('resource_type', 'video');
      formData.append('folder', 'bakugan/packaging-videos');
      
      // Add tags for better organization
      formData.append('tags', 'bakugan,packaging,post-auction');
      
      // Generate a custom public_id for better organization
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(2, 8);
      formData.append('public_id', `packaging_video_${timestamp}_${randomId}`);

      console.log('Uploading video to Cloudinary...', {
        fileName: file.name,
        fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        fileType: file.type,
        cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
      });

      const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
      if (!cloudName) {
        throw new Error('Cloudinary cloud name is not configured');
      }

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();
      
      console.log('Cloudinary response:', { 
        ok: response.ok, 
        status: response.status,
        statusText: response.statusText,
        hasSecureUrl: !!data.secure_url,
        publicId: data.public_id,
        error: data.error,
        message: data.message
      });
      
      if (response.ok && data.secure_url) {
        console.log('✅ Video uploaded successfully:', {
          url: data.secure_url,
          publicId: data.public_id,
          format: data.format,
          duration: data.duration,
          bytes: data.bytes
        });
        return data.secure_url;
      } else {
        let errorMessage = 'Upload failed';
        
        if (data.error) {
          errorMessage = data.error.message || data.error.toString();
        } else if (data.message) {
          errorMessage = data.message;
        } else if (!response.ok) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        
        console.error('❌ Cloudinary upload error:', {
          status: response.status,
          statusText: response.statusText,
          error: data.error,
          message: data.message,
          fullResponse: data
        });
        
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('❌ Error uploading video:', error);
      
      let userMessage = 'Failed to upload video. ';
      
      if (error instanceof Error) {
        if (error.message.includes('network') || error.message.includes('fetch')) {
          userMessage += 'Please check your internet connection and try again.';
        } else if (error.message.includes('413') || error.message.includes('too large')) {
          userMessage += 'File is too large. Please try a smaller video file.';
        } else if (error.message.includes('401') || error.message.includes('unauthorized')) {
          userMessage += 'Upload configuration error. Please contact support.';
        } else if (error.message.includes('400') || error.message.includes('bad request')) {
          userMessage += 'Invalid file format. Please use MP4, MOV, AVI, or WebM format.';
        } else {
          userMessage += error.message;
        }
      } else {
        userMessage += 'Unknown error occurred. Please try again.';
      }
      
      alert(userMessage);
      return null;
    } finally {
      setVideoUploading(false);
    }
  };

  const handleDisputeVideoUpload = async (file: File) => {
    if (!file) return null;

    setUploadingDispute(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', 'bakugan_videos');
      formData.append('resource_type', 'video');
      formData.append('folder', 'bakugan/dispute-videos');
      
      // Add tags for better organization
      formData.append('tags', 'bakugan,dispute,buyer-report');
      
      // Generate a custom public_id for better organization
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(2, 8);
      formData.append('public_id', `dispute_video_${timestamp}_${randomId}`);

      const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
      if (!cloudName) {
        throw new Error('Cloudinary cloud name is not configured');
      }

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();
      
      if (response.ok && data.secure_url) {
        return data.secure_url;
      } else {
        let errorMessage = 'Upload failed';
        
        if (data.error) {
          errorMessage = data.error.message || data.error.toString();
        } else if (data.message) {
          errorMessage = data.message;
        } else if (!response.ok) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error uploading dispute video:', error);
      
      let userMessage = 'Failed to upload video. ';
      
      if (error instanceof Error) {
        if (error.message.includes('network') || error.message.includes('fetch')) {
          userMessage += 'Please check your internet connection and try again.';
        } else if (error.message.includes('413') || error.message.includes('too large')) {
          userMessage += 'File is too large. Please try a smaller video file.';
        } else if (error.message.includes('401') || error.message.includes('unauthorized')) {
          userMessage += 'Upload configuration error. Please contact support.';
        } else if (error.message.includes('400') || error.message.includes('bad request')) {
          userMessage += 'Invalid file format. Please use MP4, MOV, AVI, or WebM format.';
        } else {
          userMessage += error.message;
        }
      } else {
        userMessage += 'Unknown error occurred. Please try again.';
      }
      
      alert(userMessage);
      return null;
    } finally {
      setUploadingDispute(false);
    }
  };

  const handleDisputeVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setDisputeVideos(prev => [...prev, ...files]);
      
      // Create preview URLs
      const newPreviewUrls = files.map(file => URL.createObjectURL(file));
      setDisputeVideoUrls(prev => [...prev, ...newPreviewUrls]);
    }
  };

  const removeDisputeVideo = (index: number) => {
    setDisputeVideos(prev => prev.filter((_, i) => i !== index));
    setDisputeVideoUrls(prev => {
      // Revoke the URL to free memory
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleCreateDisputeWithVideos = async () => {
    if (!disputeReason.trim()) return;

    setActionLoading(true);
    try {
      // Upload videos first
      const uploadedVideoUrls: string[] = [];
      
      for (const video of disputeVideos) {
        const videoUrl = await handleDisputeVideoUpload(video);
        if (videoUrl) {
          uploadedVideoUrls.push(videoUrl);
        }
      }

      // Create dispute with videos
      await handleAction('create_dispute', { 
        disputeReason,
        disputeVideos: uploadedVideoUrls
      });

      // Reset form
      setDisputeReason('');
      setDisputeVideos([]);
      setDisputeVideoUrls(prev => {
        prev.forEach(url => URL.revokeObjectURL(url));
        return [];
      });
    } catch (error) {
      console.error('Error creating dispute:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleShipWithVideo = async () => {
    let videoUrl = packagingVideoUrl;
    
    if (packagingVideo && !packagingVideoUrl) {
      videoUrl = await handleVideoUpload(packagingVideo);
      if (!videoUrl) return; // Upload failed
    }

    await handleAction('ship_item', { 
      trackingNumber, 
      packagingVideoUrl: videoUrl 
    });
    
    // Reset form
    setPackagingVideo(null);
    setPackagingVideoUrl('');
    setAgreeToPolicy(false);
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
              Data Not Found
            </h2>
            <p className="text-gray-400">
              The post-auction record you're looking for was not found
            </p>
          </div>
        </div>
      </div>
    );
  }

  const userRole = getUserRole();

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
              Back
            </button>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Post-Auction Management
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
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
                    <div className="flex items-center gap-2">
                      <span className="text-blue-400">👤</span>
                      <span className="text-sm text-gray-300">
                        Your Role: <span className="text-blue-400 font-medium">
                          {userRole === 'buyer' ? 'Buyer' : 'Seller'}
                        </span>
                      </span>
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
                trackingNumber={postAuction.trackingNumber}
              />

              {/* Actions Card */}
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <span className="text-blue-400">⚡</span>
                    Actions
                  </h3>
                  <div className={`px-4 py-2 rounded-full text-sm font-medium border flex items-center gap-2 ${statusColors[postAuction.status as keyof typeof statusColors]}`}>
                    <span>⏰</span>
                    {statusLabels[postAuction.status as keyof typeof statusLabels]}
                  </div>
                </div>

                {/* Payment Deadline Countdown */}
                {postAuction.status === 'payment_pending' && (
                  <div className={`p-4 rounded-xl mb-6 border ${isPaymentOverdue() ? 'bg-red-500/10 border-red-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
                    <PaymentCountdown 
                      deadline={postAuction.paymentDeadline} 
                      isOverdue={isPaymentOverdue()} 
                    />
                  </div>
                )}

                {/* Tracking Number Display */}
                {postAuction.trackingNumber && (
                  <div className="mb-6 bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-purple-400">📦</span>
                      <span className="text-sm text-gray-400">Tracking Number</span>
                    </div>
                    <p className="font-mono text-sm bg-gray-600/30 px-3 py-2 rounded-lg border border-gray-500/30 text-white">
                      {postAuction.trackingNumber}
                    </p>
                  </div>
                )}

                {/* Packaging Video Display */}
                {postAuction.packagingVideoUrl && (
                  <div className="mb-6 bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-orange-400">🎥</span>
                      <span className="text-sm text-gray-400">Packaging Video</span>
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
                      >
                        <source src={postAuction.packagingVideoUrl} type="video/mp4" />
                        <source src={postAuction.packagingVideoUrl} type="video/webm" />
                        <source src={postAuction.packagingVideoUrl} type="video/ogg" />
                        Your browser does not support the video tag.
                      </video>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      This video shows the packaging process for verification purposes.
                    </p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="space-y-4">
                  {/* Buyer Actions */}
                  {userRole === 'buyer' && (
                    <>
                      {postAuction.status === 'payment_pending' && (
                        <>
                          {postAuction.auction?.currentPrice && postAuction.auction.currentPrice > 0 ? (
                            <button
                              onClick={handlePaymentClick}
                              disabled={actionLoading}
                              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                            >
                              <span>💳</span>
                              {actionLoading ? 'Processing...' : 'Confirm Payment'}
                            </button>
                          ) : (
                            <div className="w-full bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-red-400">⚠️</span>
                                <h4 className="font-medium text-red-300">Payment Error</h4>
                              </div>
                              <p className="text-red-200 text-sm">
                                Invalid auction price data. Please contact support for assistance.
                              </p>
                            </div>
                          )}
                        </>
                      )}

                      {postAuction.status === 'shipped' && (
                        <div className="space-y-3">
                          <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 mb-4">
                            <div className="flex items-start gap-3">
                              <span className="text-blue-400 text-lg">ℹ️</span>
                              <div>
                                <p className="text-blue-300 text-sm font-medium mb-1">
                                  Receipt Confirmation
                                </p>
                                <p className="text-blue-200 text-xs">
                                  When confirmed, the system will:
                                  <br />• Deduct 3% platform fee from sale amount
                                  <br />• Transfer funds to seller immediately
                                  <br />• Record transaction history
                                  <br />• Complete transaction automatically
                                </p>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => handleAction('confirm_delivery')}
                            disabled={actionLoading}
                            className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                          >
                            <span>✅</span>
                            {actionLoading ? 'Processing...' : 'Confirm Receipt and Complete Transaction'}
                          </button>
                          
                          <div className="border-t border-gray-600/30 pt-4">
                            <textarea
                              placeholder="Describe the issue (if there are any problems)"
                              value={disputeReason}
                              onChange={(e) => setDisputeReason(e.target.value)}
                              rows={3}
                              className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all duration-200"
                            />
                            
                            {/* Video Upload for Buyer Reports */}
                            <div className="mt-4">
                              <div className="flex items-center gap-2 mb-3">
                                <span className="text-red-400">🎥</span>
                                <h4 className="text-sm font-medium text-white">Upload Video for Verification (For Buyer)</h4>
                              </div>
                              
                              <input
                                type="file"
                                accept="video/*"
                                multiple
                                onChange={handleDisputeVideoSelect}
                                className="w-full bg-gray-600/30 border border-gray-500/30 rounded-lg px-3 py-2 text-sm text-white file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-red-600 file:text-white hover:file:bg-red-700 file:cursor-pointer"
                              />
                              
                              <div className="text-xs text-gray-400 mt-1">
                                <p>• Supported video files (MP4, MOV, AVI, WebM)</p>
                                <p>• Multiple files can be uploaded as evidence</p>
                                <p>• Videos help verify product condition</p>
                              </div>
                              
                              {/* Video Previews */}
                              {disputeVideoUrls.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                  {disputeVideoUrls.map((url, index) => (
                                    <div key={index} className="relative">
                                      <video 
                                        src={url} 
                                        className="w-32 h-20 object-cover rounded border"
                                        controls
                                        preload="metadata"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeDisputeVideo(index)}
                                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                              
                              {uploadingDispute && (
                                <div className="flex items-center gap-2 text-sm text-red-400 mt-2">
                                  <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin"></div>
                                  <span>Uploading video...</span>
                                </div>
                              )}
                            </div>

                            <button
                              onClick={handleCreateDisputeWithVideos}
                              disabled={actionLoading || uploadingDispute || !disputeReason.trim()}
                              className="w-full mt-4 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                            >
                              <span>⚠️</span>
                              {actionLoading ? 'Processing...' : uploadingDispute ? 'Uploading...' : 'Report Issue'}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Seller Actions */}
                  {userRole === 'seller' && (
                    <>
                      {postAuction.status === 'payment_confirmed' && (
                        <div className="space-y-4">
                          {/* Tracking Number Input */}
                          <input
                            type="text"
                            placeholder="Enter tracking number"
                            value={trackingNumber}
                            onChange={(e) => setTrackingNumber(e.target.value)}
                            className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all duration-200"
                          />

                          {/* Video Upload Section */}
                          <div className="bg-gray-700/20 rounded-xl p-4 border border-gray-600/30">
                            <div className="flex items-center gap-2 mb-3">
                              <span className="text-orange-400">🎥</span>
                              <h4 className="text-sm font-medium text-white">Packaging Video (Optional)</h4>
                            </div>
                            
                            <div className="space-y-3">
                              <input
                                type="file"
                                accept="video/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    // Check file size (max 500MB - will be compressed by Cloudinary)
                                    if (file.size > 500 * 1024 * 1024) {
                                      alert('Video file must be less than 500MB. Large files will be automatically compressed during upload.');
                                      e.target.value = '';
                                      return;
                                    }
                                    setPackagingVideo(file);
                                  }
                                }}
                                className="w-full bg-gray-600/30 border border-gray-500/30 rounded-lg px-3 py-2 text-sm text-white file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-purple-600 file:text-white hover:file:bg-purple-700 file:cursor-pointer"
                              />
                              
                              <div className="text-xs text-gray-400 mt-1">
                                <p>• Maximum file size: 500MB</p>
                                <p>• Large videos will be automatically compressed for optimal streaming</p>
                                <p>• Supported formats: MP4, MOV, AVI, WebM</p>
                              </div>
                              
                              {packagingVideo && (
                                <div className="flex items-center gap-2 text-sm text-green-400">
                                  <span>✅</span>
                                  <span>Video selected: {packagingVideo.name}</span>
                                  <button
                                    onClick={() => setPackagingVideo(null)}
                                    className="text-red-400 hover:text-red-300 ml-2"
                                  >
                                    ✕
                                  </button>
                                </div>
                              )}

                              {videoUploading && (
                                <div className="flex items-center gap-2 text-sm text-blue-400">
                                  <div className="w-4 h-4 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                                  <span>Uploading video...</span>
                                </div>
                              )}

                              {/* Policy Warning */}
                              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                                <div className="flex items-start gap-2">
                                  <input
                                    type="checkbox"
                                    id="agreeToPolicy"
                                    checked={agreeToPolicy}
                                    onChange={(e) => setAgreeToPolicy(e.target.checked)}
                                    className="mt-1 w-4 h-4 text-purple-600 bg-gray-700 border-gray-600 rounded focus:ring-purple-500 focus:ring-2"
                                  />
                                  <label htmlFor="agreeToPolicy" className="text-xs text-yellow-200 cursor-pointer">
                                    I understand that without uploading a packaging video, I will not have evidence in case of transaction disputes or issues.
                                  </label>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Ship Button */}
                          <button
                            onClick={handleShipWithVideo}
                            disabled={actionLoading || videoUploading || !trackingNumber.trim() || (!packagingVideo && !agreeToPolicy)}
                            className="w-full bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                          >
                            <span>🚚</span>
                            {actionLoading ? 'Processing...' : videoUploading ? 'Uploading...' : 'Confirm Shipping'}
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {/* Dispute Display */}
                  {postAuction.status === 'disputed' && postAuction.disputeReason && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-red-400">⚠️</span>
                        <h4 className="font-medium text-red-300">Dispute Reason:</h4>
                      </div>
                      <p className="text-red-200 text-sm mb-3">{postAuction.disputeReason}</p>
                      <p className="text-red-300 text-xs">
                        * This item is under dispute. Please wait for admin review.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Chat Sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] h-[600px] flex flex-col">
                <div className="p-4 border-b border-gray-700/50">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-blue-400">💬</span>
                    <h3 className="text-lg font-semibold text-white">Chat</h3>
                  </div>
                  <p className="text-sm text-gray-400">
                    Communicate with {userRole === 'buyer' ? 'Seller' : 'Buyer'}
                  </p>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="text-4xl mb-2">💬</div>
                      <p className="text-gray-500 text-sm">
                        No messages yet
                      </p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      // Safety check for message.sender
                      if (!message.sender || !message.sender._id) {
                        return null;
                      }
                      
                      return (
                        <div
                          key={message._id}
                          className={`flex ${message.sender._id === session?.user?.id ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-xs px-4 py-2 rounded-2xl text-sm ${
                              message.sender.isAdmin
                                ? 'bg-gradient-to-r from-purple-600 to-purple-700 text-white border border-purple-500/30'
                                : message.sender._id === session?.user?.id
                                ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
                                : 'bg-gray-700/50 text-gray-100 border border-gray-600/30'
                            }`}
                          >
                            {/* Admin Badge */}
                            {message.sender.isAdmin && (
                              <div className="flex items-center gap-1 mb-2">
                                <span className="bg-purple-500 text-white text-xs px-2 py-1 rounded-full font-medium">
                                  Admin
                                </span>
                                <span className="text-xs text-purple-200">
                                  {message.sender.name}
                                </span>
                              </div>
                            )}
                            
                            <p className="break-words">{message.message}</p>
                            <div className="flex items-center gap-1 mt-1">
                              <span className="text-xs opacity-70">📅</span>
                              <p className={`text-xs opacity-70 ${
                                message.sender.isAdmin
                                  ? 'text-purple-200'
                                  : message.sender._id === session?.user?.id
                                  ? 'text-blue-100'
                                  : 'text-gray-400'
                              }`}>
                                {formatDistanceToNow(new Date(message.timestamp), { 
                                  addSuffix: true, 
                                  locale: enUS 
                                })}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }).filter(Boolean)
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message Input */}
                <div className="p-4 border-t border-gray-700/50">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      disabled={sending}
                      className="flex-1 bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 disabled:opacity-50"
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!newMessage.trim() || sending}
                      className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 py-2 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center shadow-lg"
                    >
                      {sending ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <span>📤</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Confirmation Popup */}
          {showPaymentConfirm && paymentDetails && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-gradient-to-b from-gray-900/95 to-gray-800/95 backdrop-blur-xl rounded-2xl border border-gray-700/50 shadow-[0_0_30px_rgba(59,130,246,0.3)] max-w-md w-full p-6">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-3xl">💳</span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">
                    Confirm Payment
                  </h3>
                  <p className="text-gray-400 text-sm">
                    Please review the payment details before confirming
                  </p>
                </div>

                <div className="space-y-4 mb-6">
                  <div className="bg-gray-700/30 rounded-xl p-4 border border-gray-600/30">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-gray-400 text-sm">Full Auction Price:</span>
                      <span className="text-white font-medium">
                        ฿{paymentDetails.fullPrice.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-gray-400 text-sm">Deposit Paid:</span>
                      <span className="text-green-400 font-medium">
                        -฿{paymentDetails.depositAmount.toLocaleString()}
                      </span>
                    </div>
                    <div className="border-t border-gray-600/30 pt-2 mt-2">
                      <div className="flex justify-between items-center">
                        <span className="text-white font-medium">Amount to Pay:</span>
                        <span className="text-blue-400 font-bold text-lg">
                          ฿{paymentDetails.paymentAmount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <span className="text-yellow-400 text-lg">⚠️</span>
                      <div>
                        <p className="text-yellow-300 text-sm font-medium mb-1">
                          Payment Confirmation
                        </p>
                        <p className="text-yellow-200 text-xs">
                          This amount will be deducted from your account balance. 
                          The deposit you paid during bidding has already been applied.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowPaymentConfirm(false)}
                    disabled={actionLoading}
                    className="flex-1 bg-gray-600/50 hover:bg-gray-600/70 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmPayment}
                    disabled={actionLoading}
                    className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    {actionLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Processing...
                      </>
                    ) : (
                      <>
                        <span>✅</span>
                        Confirm Payment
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

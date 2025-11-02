'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { th } from 'date-fns/locale';

interface PostAuction {
  _id: string;
  auction: {
    _id: string;
    bakugan: {
      name: string;
      image?: string;
    };
    currentPrice: number;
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
  createdAt: string;
}

const statusLabels = {
  payment_pending: 'รอการชำระเงิน',
  payment_confirmed: 'ยืนยันการชำระเงินแล้ว',
  shipped: 'จัดส่งแล้ว',
  delivered: 'ได้รับสินค้าแล้ว',
  completed: 'เสร็จสิ้น',
  disputed: 'มีข้อพิพาท',
  cancelled: 'ยกเลิก'
};

const statusColors = {
  payment_pending: 'bg-yellow-100 text-yellow-800',
  payment_confirmed: 'bg-blue-100 text-blue-800',
  shipped: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  disputed: 'bg-red-100 text-red-800',
  cancelled: 'bg-gray-100 text-gray-800'
};

export default function PostAuctionPage() {
  const { data: session } = useSession();
  const [postAuctions, setPostAuctions] = useState<PostAuction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'buyer' | 'seller'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    fetchPostAuctions();
  }, [filter, statusFilter]);

  const fetchPostAuctions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filter !== 'all') params.append('role', filter);
      if (statusFilter) params.append('status', statusFilter);

      const response = await fetch(`/api/post-auction?${params}`);
      const data = await response.json();

      if (response.ok) {
        setPostAuctions(data.postAuctions);
      } else {
        console.error('Error fetching post-auctions:', data.error);
      }
    } catch (error) {
      console.error('Error fetching post-auctions:', error);
    } finally {
      setLoading(false);
    }
  };

  const isPaymentOverdue = (deadline: string) => {
    return new Date() > new Date(deadline);
  };

  const getUserRole = (postAuction: PostAuction) => {
    if (!session?.user?.id) return null;
    return postAuction.buyer._id === session.user.id ? 'buyer' : 'seller';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg shadow p-6">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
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
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-blue-300 mb-2">
              Post-Auction Management
            </h1>
            <p className="text-gray-300">
              Manage payments, shipping, and post-auction communications
            </p>
          </div>

          {/* Filters */}
          <div className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl border border-gray-700/50 p-6 mb-6">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Role
                </label>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as 'all' | 'buyer' | 'seller')}
                  className="bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All</option>
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All</option>
                  <option value="payment_pending">Payment Pending</option>
                  <option value="payment_confirmed">Payment Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="completed">Completed</option>
                  <option value="disputed">Disputed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {/* Post Auctions List */}
          <div className="space-y-6">
            {postAuctions.length === 0 ? (
              <div className="bg-blue-900/20 rounded-lg p-8 text-center border border-blue-800/30">
                <div className="text-blue-400 mb-4 opacity-50">
                  <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-blue-300 mb-2">
                  No post-auction items found
                </h3>
                <p className="text-gray-300">
                  You don't have any post-auction transactions to manage.
                </p>
              </div>
            ) : (
              postAuctions.map((postAuction) => {
                const userRole = getUserRole(postAuction);
                const isOverdue = postAuction.status === 'payment_pending' && isPaymentOverdue(postAuction.paymentDeadline);
                
                const statusColors = {
                  payment_pending: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
                  payment_confirmed: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
                  shipped: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
                  delivered: 'bg-green-500/20 text-green-400 border border-green-500/30',
                  completed: 'bg-green-500/20 text-green-400 border border-green-500/30',
                  disputed: 'bg-red-500/20 text-red-400 border border-red-500/30',
                  cancelled: 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                };

                const statusLabels = {
                  payment_pending: 'Payment Pending',
                  payment_confirmed: 'Payment Confirmed',
                  shipped: 'Shipped',
                  delivered: 'Delivered',
                  completed: 'Completed',
                  disputed: 'Disputed',
                  cancelled: 'Cancelled'
                };
                
                return (
                  <div key={postAuction._id} className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl border border-gray-700/50 shadow-lg hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all duration-300">
                    <div className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-4 mb-4">
                            {postAuction.auction.bakugan.image && (
                              <img
                                src={postAuction.auction.bakugan.image}
                                alt={postAuction.auction.bakugan.name}
                                className="w-16 h-16 object-cover rounded-lg"
                              />
                            )}
                            <div>
                              <h3 className="text-lg font-semibold text-white">
                                {postAuction.auction.bakugan.name}
                              </h3>
                              <p className="text-blue-400 font-medium">
                                ฿{postAuction.auction.currentPrice.toLocaleString()}
                              </p>
                              <p className="text-sm text-gray-400">
                                Role: {userRole === 'buyer' ? 'Buyer' : 'Seller'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                              <p className="text-sm text-gray-400">Buyer</p>
                              <p className="font-medium text-gray-300">{postAuction.buyer.name}</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-400">Seller</p>
                              <p className="font-medium text-gray-300">{postAuction.seller.name}</p>
                            </div>
                          </div>

                          {postAuction.status === 'payment_pending' && (
                            <div className={`p-3 rounded-md mb-4 ${isOverdue ? 'bg-red-900/30 border border-red-500/30' : 'bg-yellow-900/30 border border-yellow-500/30'}`}>
                              <p className={`text-sm ${isOverdue ? 'text-red-400' : 'text-yellow-400'}`}>
                                {isOverdue ? '⚠️ Payment Overdue' : '⏰ Payment Due'}: {' '}
                                {formatDistanceToNow(new Date(postAuction.paymentDeadline), { 
                                  addSuffix: true, 
                                  locale: th 
                                })}
                              </p>
                            </div>
                          )}

                          {postAuction.trackingNumber && (
                            <div className="mb-4">
                              <p className="text-sm text-gray-400">Tracking Number</p>
                              <p className="font-mono text-sm bg-gray-800/50 px-2 py-1 rounded border border-gray-700/50 text-blue-400">
                                {postAuction.trackingNumber}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[postAuction.status as keyof typeof statusColors]}`}>
                            {statusLabels[postAuction.status as keyof typeof statusLabels]}
                          </span>
                          
                          <Link
                            href={`/post-auction/${postAuction._id}`}
                            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
                          >
                            Manage
                          </Link>
                        </div>
                      </div>

                      <div className="text-xs text-gray-500 mt-4 pt-4 border-t border-gray-700/50">
                        Created: {formatDistanceToNow(new Date(postAuction.createdAt), { 
                          addSuffix: true, 
                          locale: th 
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

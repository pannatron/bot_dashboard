'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { formatDistanceToNow } from 'date-fns';

type ViewMode = 'purchases' | 'sales';

// Countdown Component for real-time countdown
const PaymentCountdown: React.FC<{ deadline: string }> = ({ deadline }) => {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [isOverdue, setIsOverdue] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const target = new Date(deadline).getTime();
      const difference = target - now;

      if (difference <= 0) {
        setIsOverdue(true);
        setTimeLeft('Payment Overdue');
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeLeft(`in ${days}d ${hours}h ${minutes}m ${seconds}s`);
      } else if (hours > 0) {
        setTimeLeft(`in ${hours}h ${minutes}m ${seconds}s`);
      } else if (minutes > 0) {
        setTimeLeft(`in ${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`in ${seconds}s`);
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [deadline]);

  return (
    <div className={`p-3 rounded-md mb-4 ${isOverdue ? 'bg-red-900/30 border border-red-500/30' : 'bg-orange-900/30 border border-orange-500/30'}`}>
      <p className={`text-sm font-semibold ${isOverdue ? 'text-red-400' : 'text-orange-400'}`}>
        {isOverdue ? '⚠️ Payment Overdue' : '💰 Payment Required'}: {timeLeft}
      </p>
    </div>
  );
};

const OrdersPage: React.FC = () => {
  const { data: session, status } = useSession();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('purchases');
  const [typeFilter, setTypeFilter] = useState<'all' | 'auction' | 'blindbox'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('processing');

  // Redirect if not logged in
  useEffect(() => {
    if (status !== 'loading' && !session) {
      window.location.href = '/auth/signin?callbackUrl=/orders';
    }
  }, [session, status]);

  // Fetch orders
  useEffect(() => {
    const fetchOrders = async () => {
      if (!session?.user?.id) return;
      
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (typeFilter !== 'all') params.append('type', typeFilter);
        
        // Set role based on view mode
        if (viewMode === 'purchases') {
          params.append('role', 'buyer');
        } else {
          // For sales view, get both seller and creator roles
          params.append('role', 'all');
        }
        
        const response = await fetch(`/api/orders?${params}`);
        const data = await response.json();

        if (response.ok) {
          let filteredOrders = data.orders || [];
          
          // If in sales view, filter to show only seller/creator orders
          if (viewMode === 'sales') {
            filteredOrders = filteredOrders.filter((order: any) => 
              order.userRole === 'seller' || order.userRole === 'creator'
            );
          }

          // Filter by processing/completed mode
          const processingStatuses = ['disputed', 'payment_pending', 'payment_confirmed', 'shipped', 'delivered'];
          const completedStatuses = ['completed', 'cancelled'];

          if (statusFilter === 'processing') {
            filteredOrders = filteredOrders.filter((order: any) => 
              processingStatuses.includes(order.status)
            );
          } else if (statusFilter === 'completed') {
            filteredOrders = filteredOrders.filter((order: any) => 
              completedStatuses.includes(order.status)
            );
          } else if (statusFilter && statusFilter !== 'processing' && statusFilter !== 'completed') {
            // Specific status filter
            filteredOrders = filteredOrders.filter((order: any) => 
              order.status === statusFilter
            );
          }
          
          setOrders(filteredOrders);
        } else {
          setError(data.error || 'Failed to fetch orders');
        }
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching orders');
      } finally {
        setLoading(false);
      }
    };

    if (session?.user?.id) {
      fetchOrders();
    }
  }, [typeFilter, statusFilter, viewMode, session]);

  if (status === 'loading' || loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold text-blue-300">My Orders</h1>
              <div className="animate-pulse bg-gray-800/70 h-10 w-32 rounded-lg"></div>
            </div>
            <div className="animate-pulse space-y-6">
              {[...Array(3)].map((_, index) => (
                <div key={index} className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl p-6 border border-gray-700/50">
                  <div className="h-6 bg-gray-800/70 rounded-lg w-3/4 mb-4"></div>
                  <div className="h-4 bg-gray-800/70 rounded-lg w-1/2"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  const statusColors: Record<string, string> = {
    payment_pending: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
    payment_confirmed: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
    shipped: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
    delivered: 'bg-green-500/20 text-green-400 border border-green-500/30',
    completed: 'bg-green-500/20 text-green-400 border border-green-500/30',
    disputed: 'bg-red-500/20 text-red-400 border border-red-500/30',
    cancelled: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
    multiple: 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30',
  };

  const statusIcons: Record<string, string> = {
    payment_pending: '💰',
    payment_confirmed: '📦',
    shipped: '🚚',
    delivered: '✅',
    completed: '✅',
    disputed: '🚨',
    cancelled: '❌',
    multiple: '📋',
  };

  const statusLabels: Record<string, string> = {
    payment_pending: 'Payment Pending',
    payment_confirmed: 'Payment Confirmed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    completed: 'Completed',
    disputed: 'Disputed',
    cancelled: 'Cancelled',
    multiple: 'Multiple Shipments',
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
          {/* Header */}
          <div className="p-6 border-b border-gray-800/50">
            <h1 className="text-2xl font-bold text-blue-300">
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                My Orders
              </div>
            </h1>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-gray-800/50">
            <button
              onClick={() => setViewMode('purchases')}
              className={`flex-1 py-4 px-6 text-sm font-medium transition-all ${
                viewMode === 'purchases'
                  ? 'text-blue-400 border-b-2 border-blue-500 bg-blue-500/10'
                  : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                My Purchases
                {viewMode === 'purchases' && orders.length > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs bg-blue-500/20 text-blue-400 rounded-full">
                    {orders.length}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => setViewMode('sales')}
              className={`flex-1 py-4 px-6 text-sm font-medium transition-all ${
                viewMode === 'sales'
                  ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10'
                  : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Sales & Shipping
                {viewMode === 'sales' && orders.length > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs bg-emerald-500/20 text-emerald-400 rounded-full">
                    {orders.length}
                  </span>
                )}
              </div>
            </button>
          </div>

          <div className="p-6">
            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Type</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Types</option>
                  <option value="auction">Auction</option>
                  <option value="blindbox">BlindBox</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="processing">Processing (All Active Orders)</option>
                  <option value="completed">Completed</option>
                  <option disabled>──────────</option>
                  <option value="disputed">Disputed</option>
                  <option value="payment_pending">Payment Pending</option>
                  <option value="payment_confirmed">Payment Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 p-4 mb-6 rounded-md">
                <div className="flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <p>{error}</p>
                </div>
              </div>
            )}

            {/* Orders List */}
            {orders.length === 0 ? (
              <div className={`rounded-lg p-8 text-center border ${
                statusFilter === 'completed'
                  ? 'bg-green-900/20 border-green-800/30'
                  : 'bg-orange-900/20 border-orange-800/30'
              }`}>
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-16 w-16 mx-auto mb-4 opacity-50 ${
                  statusFilter === 'completed' ? 'text-green-400' : 'text-orange-400'
                }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                <h2 className={`text-xl font-medium mb-2 ${
                  statusFilter === 'completed' ? 'text-green-300' : 'text-orange-300'
                }`}>
                  {statusFilter === 'completed' ? 'No Completed Orders' : 'No Orders Found'}
                </h2>
                <p className="text-gray-300">
                  {statusFilter === 'completed' 
                    ? 'You don\'t have any completed orders yet.' 
                    : 'You don\'t have any orders matching the selected filters.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {orders.map((orderItem) => {
                  const { type, order, userRole } = orderItem;
                  
                  // Render Auction Order
                  if (type === 'auction') {
                    const postAuction = order;
                    const isPaymentOverdue = new Date() > new Date(postAuction.paymentDeadline);
                    const isBuyer = userRole === 'buyer';
                    
                    // Determine if this order needs action
                    const needsAction = 
                      (isBuyer && postAuction.status === 'payment_pending') ||
                      (!isBuyer && postAuction.status === 'payment_confirmed') ||
                      postAuction.status === 'disputed';

                    // Card border color based on priority
                    const cardBorderColor = postAuction.status === 'disputed' 
                      ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.3)]'
                      : needsAction 
                        ? 'border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.2)]'
                        : 'border-gray-700/50';
                    
                    return (
                      <div key={postAuction._id} className={`bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl overflow-hidden border shadow-lg hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all duration-300 ${cardBorderColor}`}>
                        <div className="p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-4 flex-wrap">
                                <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                  Auction
                                </span>
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[postAuction.status]}`}>
                                  {statusIcons[postAuction.status]} {statusLabels[postAuction.status]}
                                </span>
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                  isBuyer 
                                    ? 'bg-blue-700/30 text-blue-300 border border-blue-600/30' 
                                    : 'bg-emerald-700/30 text-emerald-300 border border-emerald-600/30'
                                }`}>
                                  {isBuyer ? '🛒 Buyer' : '📦 Seller'}
                                </span>
                                {needsAction && (
                                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-500/30 text-orange-300 border border-orange-500/50 animate-pulse">
                                    ⚠️ Action Required
                                  </span>
                                )}
                              </div>

                              {postAuction.auction?.bakugan && (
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
                                      ฿{postAuction.auction.currentPrice?.toLocaleString()}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {/* Action Messages */}
                              {postAuction.status === 'disputed' && (
                                <div className="p-3 rounded-md mb-4 bg-red-900/30 border border-red-500/30">
                                  <p className="text-sm font-semibold text-red-400">
                                    🚨 Dispute Active - Please check messages and resolve the issue
                                  </p>
                                </div>
                              )}

                              {postAuction.status === 'payment_pending' && isBuyer && (
                                <PaymentCountdown deadline={postAuction.paymentDeadline} />
                              )}

                              {postAuction.status === 'payment_confirmed' && !isBuyer && (
                                <div className="p-3 rounded-md mb-4 bg-orange-900/30 border border-orange-500/30">
                                  <p className="text-sm font-semibold text-orange-400">
                                    📦 Action Required: Please ship this item and add tracking number
                                  </p>
                                </div>
                              )}

                              {postAuction.status === 'shipped' && (
                                <div className="p-3 rounded-md mb-4 bg-blue-900/30 border border-blue-500/30">
                                  <p className="text-sm text-blue-400">
                                    🚚 {isBuyer ? 'Item is on the way' : 'Tracking shipment status'}
                                  </p>
                                </div>
                              )}

                              {postAuction.trackingNumber && (
                                <div className="mb-4">
                                  <p className="text-sm text-gray-400 mb-1">Tracking Number</p>
                                  <p className="font-mono text-sm bg-gray-800/50 px-3 py-2 rounded border border-gray-700/50 text-blue-400 inline-block">
                                    {postAuction.trackingNumber}
                                  </p>
                                </div>
                              )}

                              {!isBuyer && postAuction.shippingAddress && (
                                <div className="mb-4 p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
                                  <p className="text-sm text-gray-400 mb-1">Shipping Address</p>
                                  <p className="text-sm text-gray-300">{postAuction.shippingAddress}</p>
                                </div>
                              )}
                            </div>

                            <Link
                              href={`/post-auction/${postAuction._id}`}
                              className="ml-4 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors text-sm font-medium whitespace-nowrap"
                            >
                              Manage
                            </Link>
                          </div>

                          <div className="text-xs text-gray-500 mt-4 pt-4 border-t border-gray-700/50">
                            Created: {formatDistanceToNow(new Date(postAuction.createdAt), { 
                              addSuffix: true
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  
                  // Render BlindBox Order
                  if (type === 'blindbox') {
                    const postBlindBox = order;
                    const shipments = postBlindBox.shipments || [];
                    const isCreator = userRole === 'creator';

                    // Check if any shipment needs action
                    const needsAction = isCreator && shipments.some((s: any) => 
                      s.status === 'payment_confirmed' || s.status === 'disputed'
                    );
                    const hasDispute = shipments.some((s: any) => s.status === 'disputed');

                    const cardBorderColor = hasDispute
                      ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.3)]'
                      : needsAction 
                        ? 'border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.2)]'
                        : 'border-gray-700/50';
                    
                    return (
                      <div key={postBlindBox._id} className={`bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl overflow-hidden border shadow-lg hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all duration-300 ${cardBorderColor}`}>
                        <div className="p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-4 flex-wrap">
                                <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-500/20 text-purple-400 border border-purple-500/30">
                                  BlindBox
                                </span>
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[orderItem.status]}`}>
                                  {statusIcons[orderItem.status]} {statusLabels[orderItem.status]}
                                </span>
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                  isCreator 
                                    ? 'bg-emerald-700/30 text-emerald-300 border border-emerald-600/30' 
                                    : 'bg-blue-700/30 text-blue-300 border border-blue-600/30'
                                }`}>
                                  {isCreator ? '📦 Creator' : '🛒 Buyer'}
                                </span>
                                {needsAction && (
                                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-500/30 text-orange-300 border border-orange-500/50 animate-pulse">
                                    ⚠️ Action Required
                                  </span>
                                )}
                              </div>

                              {postBlindBox.blindBox && (
                                <h3 className="text-lg font-semibold text-white mb-4">
                                  {postBlindBox.blindBox.title}
                                </h3>
                              )}

                              {hasDispute && (
                                <div className="p-3 rounded-md mb-4 bg-red-900/30 border border-red-500/30">
                                  <p className="text-sm font-semibold text-red-400">
                                    🚨 One or more shipments have disputes - Please check and resolve
                                  </p>
                                </div>
                              )}

                              {needsAction && !hasDispute && (
                                <div className="p-3 rounded-md mb-4 bg-orange-900/30 border border-orange-500/30">
                                  <p className="text-sm font-semibold text-orange-400">
                                    📦 Action Required: Please ship items and add tracking numbers
                                  </p>
                                </div>
                              )}

                              {/* Show shipments */}
                              <div className="space-y-3">
                                {shipments.map((shipment: any, idx: number) => (
                                  <div key={idx} className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/30">
                                    <div className="flex items-center gap-3">
                                      {shipment.bakuganImage && (
                                        <img
                                          src={shipment.bakuganImage}
                                          alt={shipment.bakuganName}
                                          className="w-12 h-12 object-cover rounded"
                                        />
                                      )}
                                      <div className="flex-1">
                                        <p className="font-medium text-gray-300">{shipment.bakuganName}</p>
                                        <p className="text-xs text-gray-400">Slot #{shipment.slotNumber}</p>
                                        {shipment.trackingNumber && (
                                          <p className="text-xs font-mono text-blue-400 mt-1">
                                            Tracking: {shipment.trackingNumber}
                                          </p>
                                        )}
                                      </div>
                                      <span className={`px-2 py-1 rounded text-xs ${statusColors[shipment.status]}`}>
                                        {statusIcons[shipment.status]} {statusLabels[shipment.status]}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <Link
                              href={`/blindbox/${postBlindBox.blindBox._id}`}
                              className="ml-4 bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700 transition-colors text-sm font-medium whitespace-nowrap"
                            >
                              View Details
                            </Link>
                          </div>

                          <div className="text-xs text-gray-500 mt-4 pt-4 border-t border-gray-700/50">
                            Created: {formatDistanceToNow(new Date(postBlindBox.createdAt), { 
                              addSuffix: true
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrdersPage;

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useMyBiddedAuctions } from '@/app/hooks/useMyBiddedAuctions';
import { useAblyOutbidNotifications } from '@/app/hooks/useAblyOutbidNotifications';
import { useOptimizedSession } from '@/app/hooks/useOptimizedSession';
import { useSession } from 'next-auth/react';
import { Auction } from '@/app/types/auction';
import Link from 'next/link';

interface ActiveAuctionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Quick Bid Input Component
const QuickBidInput: React.FC<{
  auction: Auction;
  onBidSuccess: () => void;
}> = ({ auction, onBidSuccess }) => {
  const { data: session } = useSession();
  const [bidAmount, setBidAmount] = useState<number>(auction.currentPrice + 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>('');

  const userKycStatus = session?.user?.kycStatus;
  const isOwner = session?.user?.id === auction.seller?._id;
  const minimumBid = auction.currentPrice + 0.01;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!session) {
      setError('Please sign in');
      return;
    }

    if (userKycStatus !== 'approved') {
      setError('KYC required');
      return;
    }

    if (isOwner) {
      setError('Cannot bid on own auction');
      return;
    }

    if (bidAmount < minimumBid) {
      setError(`Min ฿${minimumBid.toFixed(2)}`);
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch(`/api/auctions/${auction._id}/bid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: bidAmount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to place bid');
      }

      onBidSuccess();
      setBidAmount(auction.currentPrice + 1); // Reset to new minimum

    } catch (err: any) {
      setError(err.message || 'Failed to bid');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canBid = session && userKycStatus === 'approved' && !isOwner;

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 p-2 bg-gray-900/50 rounded-lg border border-gray-700/50 backdrop-blur-sm">
      <input
        type="number"
        min={minimumBid}
        step="0.01"
        value={bidAmount}
        onChange={(e) => setBidAmount(parseFloat(e.target.value) || minimumBid)}
        className="w-24 px-3 py-1.5 text-xs bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 hover:border-gray-500"
        placeholder="฿ Amount"
        disabled={isSubmitting || !canBid}
      />
      <button
        type="submit"
        disabled={isSubmitting || !canBid}
        className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 transform ${
          isSubmitting || !canBid
            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
            : 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white shadow-lg hover:shadow-emerald-500/25 hover:scale-105 active:scale-95'
        }`}
        title={!session ? 'Sign in required' : userKycStatus !== 'approved' ? 'KYC required' : isOwner ? 'Cannot bid on own auction' : 'QuickBid - Place your bid instantly'}
      >
        <div className="flex items-center gap-1">
          {isSubmitting ? (
            <>
              <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>Bidding...</span>
            </>
          ) : (
            <>
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <span>QuickBid</span>
            </>
          )}
        </div>
        {!isSubmitting && !(!canBid) && (
          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-emerald-400/20 to-green-500/20 opacity-0 hover:opacity-100 transition-opacity duration-200"></div>
        )}
      </button>
      {error && (
        <div className="flex items-center gap-1 px-2 py-1 bg-red-900/30 border border-red-500/30 rounded-md" title={error}>
          <svg className="w-3 h-3 text-red-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <span className="text-xs text-red-300 font-medium">{error}</span>
        </div>
      )}
    </form>
  );
};

const ActiveAuctionsModal: React.FC<ActiveAuctionsModalProps> = ({ isOpen, onClose }) => {
  const { myBiddedAuctions, loading, error, isConnected, refetch } = useMyBiddedAuctions({ enabled: isOpen });
  const { notifications, markAsRead } = useAblyOutbidNotifications({ enabled: isOpen });
  const { user } = useOptimizedSession();
  
  // Calculate deposits directly from myBiddedAuctions to avoid duplicate API calls
  const { deposits, totalDeposit } = useMemo(() => {
    if (!myBiddedAuctions.length || !user) {
      return { deposits: [], totalDeposit: 0 };
    }

    const calculatedDeposits = myBiddedAuctions.map(auction => {
      // Find user's first bid in this auction
      const userBids = auction.bids?.filter((bid: any) => {
        const bidUserId = bid.user?._id || bid.user?.id || bid.user;
        return bidUserId === user.id;
      }) || [];

      if (userBids.length > 0) {
        // Sort bids by timestamp to find the first bid
        const sortedUserBids = userBids.sort((a: any, b: any) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        
        const firstBid = sortedUserBids[0];
        const firstBidAmount = firstBid.amount;
        const depositAmount = Math.round(firstBidAmount * 0.1); // 10% of first bid

        return {
          auctionId: auction._id,
          bakuganName: auction.bakugan.names[0],
          firstBidAmount,
          depositAmount,
          timestamp: new Date(firstBid.timestamp)
        };
      }
      return null;
    }).filter(Boolean);

    const total = calculatedDeposits.reduce((sum: number, deposit: any) => sum + deposit.depositAmount, 0);
    
    return { 
      deposits: calculatedDeposits, 
      totalDeposit: total 
    };
  }, [myBiddedAuctions, user]);

  // Get auction IDs that have outbid notifications
  const outbidAuctionIds = notifications
    .filter(n => !n.read)
    .map(n => n.auctionId);

  // Close modal on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Format time remaining
  const formatTimeRemaining = (endTime: string) => {
    const now = new Date();
    const end = new Date(endTime);
    const diff = end.getTime() - now.getTime();

    if (diff <= 0) return 'Ended';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (days > 0) {
      return `${days}d ${hours}h`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  // Get element color
  const getElementColor = (element: string) => {
    const colors: { [key: string]: string } = {
      'Pyrus': 'text-red-400',
      'Aquos': 'text-blue-400',
      'Subterra': 'text-yellow-400',
      'Haos': 'text-gray-300',
      'Darkus': 'text-purple-400',
      'Ventus': 'text-green-400',
    };
    return colors[element] || 'text-gray-400';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-4xl bg-gray-900 rounded-xl shadow-2xl border border-gray-700">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  My Active Bids
                </h2>
                <div className="flex items-center gap-4 mt-1">
                  <span className="text-sm text-gray-400">
                    ({myBiddedAuctions.length} items)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-orange-400">
                      • Total Deposit: ฿{loading ? '...' : totalDeposit.toLocaleString()}
                    </span>
                    <Link
                      href="/settings?tab=history&subtab=bidding"
                      onClick={onClose}
                      className="text-xs bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 px-2 py-1 rounded border border-orange-500/30 transition-colors"
                      title="View bidding transactions"
                    >
                      View History
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Refresh button */}
              <button
                onClick={refetch}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                title="Refresh"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
              
              {/* Connection status */}
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className="text-xs text-gray-400">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              
              <button
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                <span className="ml-3 text-gray-400">Loading...</span>
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <div className="text-red-400 mb-2">Error occurred</div>
                <div className="text-gray-400 text-sm">{error}</div>
              </div>
            ) : myBiddedAuctions.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-2">No active bids</div>
                <div className="text-gray-500 text-sm">Your bidded auctions will appear here</div>
              </div>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {myBiddedAuctions.map((auction: Auction) => (
                  <AuctionItem 
                    key={auction._id} 
                    auction={auction} 
                    formatTimeRemaining={formatTimeRemaining}
                    getElementColor={getElementColor}
                    onClose={onClose}
                    isOutbid={outbidAuctionIds.includes(auction._id)}
                    markAsRead={markAsRead}
                    notifications={notifications}
                    deposits={deposits}
                    refetch={refetch}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Separate component for auction item to handle real-time updates
const AuctionItem: React.FC<{
  auction: Auction;
  formatTimeRemaining: (endTime: string) => string;
  getElementColor: (element: string) => string;
  onClose: () => void;
  isOutbid: boolean;
  markAsRead: (notificationId: string) => void;
  notifications: any[];
  deposits: any[];
  refetch: () => void;
}> = ({ auction, formatTimeRemaining, getElementColor, onClose, isOutbid, markAsRead, notifications, deposits, refetch }) => {
  const [timeRemaining, setTimeRemaining] = useState(formatTimeRemaining(auction.endTime));

  // Find deposit info for this auction
  const depositInfo = deposits.find(deposit => deposit.auctionId === auction._id);

  // Check if auction is still active and not ended
  const now = new Date();
  const hasEnded = now > new Date(auction.endTime);
  const isActive = auction.status === 'active' && !hasEnded;

  // Update countdown every second
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining(formatTimeRemaining(auction.endTime));
    }, 1000);

    return () => clearInterval(interval);
  }, [auction.endTime, formatTimeRemaining]);

  const handleQuickBidSuccess = () => {
    // Mark notifications for this auction as read when placing a quick bid
    const auctionNotifications = notifications.filter(n => n.auctionId === auction._id && !n.read);
    auctionNotifications.forEach(notification => {
      markAsRead(notification.id);
    });
    
    // Refresh the auction data by triggering a refetch
    refetch();
  };

  return (
    <div className={`rounded-lg p-4 border transition-all duration-300 ${
      isOutbid 
        ? 'bg-red-900/30 border-red-500/50 shadow-lg shadow-red-500/20 animate-pulse' 
        : 'bg-gray-800 border-gray-700 hover:border-gray-600'
    }`}>
      {/* Outbid Alert Banner */}
      {isOutbid && (
        <div className="mb-3 p-2 bg-red-500/20 border border-red-500/30 rounded-lg flex items-center gap-2">
          <svg className="w-4 h-4 text-red-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <span className="text-red-300 text-sm font-medium">You've been outbid!</span>
        </div>
      )}
      <div className="flex items-center gap-4">
        {/* Bakugan Image */}
        <div className="flex-shrink-0">
          {auction.bakugan.imageUrl ? (
            <img
              src={auction.bakugan.imageUrl}
              alt={auction.bakugan.names[0]}
              className="w-16 h-16 object-cover rounded-lg"
            />
          ) : (
            <div className="w-16 h-16 bg-gray-700 rounded-lg flex items-center justify-center">
              <span className="text-gray-400 text-xs">No Image</span>
            </div>
          )}
        </div>

        {/* Auction Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold text-white truncate">
                {auction.bakugan.names[0]}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-sm ${getElementColor(auction.bakugan.element)}`}>
                  {auction.bakugan.element}
                </span>
                <span className="text-gray-400 text-sm">•</span>
                <span className="text-gray-400 text-sm">{auction.bakugan.size}</span>
              </div>
            </div>
            
            <div className="text-right">
              <div className="text-lg font-bold text-green-400">
                ฿{auction.currentPrice.toLocaleString()}
              </div>
              <div className="text-xs text-gray-400">
                Starting ฿{auction.startingPrice.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Time and Bids */}
          <div className="flex items-center justify-between mt-3">
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <span className="text-gray-400">Time left: </span>
                <span className={`font-medium ${timeRemaining === 'Ended' ? 'text-red-400' : 'text-yellow-400'}`}>
                  {timeRemaining}
                </span>
              </div>
              
              <div className="text-sm">
                <span className="text-gray-400">Bids: </span>
                <span className="text-blue-400 font-medium">
                  {auction.bids.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Quick Bid Input - only show if auction is active */}
              {isActive && (
                <QuickBidInput
                  auction={auction}
                  onBidSuccess={handleQuickBidSuccess}
                />
              )}
              
              <Link
                href={`/auctions/${auction._id}`}
                onClick={() => {
                  // Mark notifications for this auction as read when clicking View Details
                  const auctionNotifications = notifications.filter(n => n.auctionId === auction._id && !n.read);
                  auctionNotifications.forEach(notification => {
                    markAsRead(notification.id);
                  });
                  onClose();
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
              >
                View Details
              </Link>
            </div>
          </div>

          {/* Latest Bid and Deposit Info */}
          {auction.bids.length > 0 && (
            <div className="mt-2 space-y-1">
              <div className="p-2 bg-gray-700 rounded text-xs">
                <span className="text-gray-400">Latest bid: </span>
                <span className="text-white font-medium">
                  {auction.bids[0].user.username || auction.bids[0].user.name}
                </span>
                <span className="text-gray-400 ml-2">
                  {new Date(auction.bids[0].timestamp).toLocaleTimeString('en-US')}
                </span>
              </div>
              
              {/* Deposit Info */}
              {depositInfo && (
                <div className="p-2 bg-orange-900/30 border border-orange-500/30 rounded text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-orange-300">
                      💰 Deposit (10% of first bid):
                    </span>
                    <span className="text-orange-400 font-medium">
                      ฿{depositInfo.depositAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="text-orange-200/70 mt-1">
                    First bid: ฿{depositInfo.firstBidAmount.toLocaleString()}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ActiveAuctionsModal;

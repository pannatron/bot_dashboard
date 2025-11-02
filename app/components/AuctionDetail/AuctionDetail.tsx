'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow, isPast, differenceInSeconds } from 'date-fns';
import { useAblyAuction } from '@/app/hooks/useAblyAuction';
import { useUserBalance } from '@/app/contexts/UserBalanceContext';
import DepositWarningPopup from '../DepositWarningPopup';
import { UserBalanceRef } from '../UserBalance';

import {
  AuctionHeader,
  BakuganInfo,
  BiddingPanel,
  BidHistory,
  LoadingState,
  ErrorState,
  NotFoundState,
  AuctionDetailProps,
  Auction,
  CountdownState,
  BiddingState,
  AnimationState,
} from './index';

const AuctionDetail: React.FC<AuctionDetailProps> = ({ auctionId }) => {
  const { data: session } = useSession();
  const router = useRouter();
  const userBalanceRef = useRef<UserBalanceRef>(null);
  const { refreshBalance } = useUserBalance();
  
  // Main state
  const [auction, setAuction] = useState<Auction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [pusherError, setPusherError] = useState<string | null>(null);

  // Deposit warning popup state
  const [showDepositWarning, setShowDepositWarning] = useState(false);
  const [userBalance, setUserBalance] = useState(0);

  // Countdown state
  const [countdown, setCountdown] = useState<CountdownState>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  // Bidding state
  const [biddingState, setBiddingState] = useState<BiddingState>({
    bidAmount: 0,
    bidError: null,
    bidSuccess: false,
    isSubmitting: false,
  });

  // Animation state
  const [animationState, setAnimationState] = useState<AnimationState>({
    newBidReceived: false,
    isOutbid: false,
    previousBidder: null,
    latestBid: null,
  });

  // Fetch user balance
  const fetchUserBalance = async () => {
    try {
      const response = await fetch('/api/user/balance');
      if (response.ok) {
        const data = await response.json();
        setUserBalance(data.user.balance);
      }
    } catch (error) {
      console.error('Error fetching user balance:', error);
    }
  };

  // Fetch auction data
  useEffect(() => {
    const fetchAuction = async () => {
      try {
        setLoading(true);
        setError(null); // Reset error state
        const response = await fetch(`/api/auctions/${auctionId}`);
        
        if (response.status === 404) {
          // Auction not found
          setAuction(null);
          setError('Auction not found');
          return;
        }
        
        if (!response.ok) {
          throw new Error('Failed to fetch auction data');
        }
        
        const data = await response.json();
        
        // Check if data is valid
        if (!data || !data._id) {
          setAuction(null);
          setError('Auction not found');
          return;
        }
        
        setAuction(data);
        
        // Set initial bid amount to current price + minimum increment
        const minIncrement = Math.max(1, Math.floor(data.currentPrice * 0.05)); // 5% or at least $1
        setBiddingState(prev => ({
          ...prev,
          bidAmount: data.currentPrice + minIncrement
        }));
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching auction data');
      } finally {
        setLoading(false);
      }
    };
    
    fetchAuction();
  }, [auctionId]);

  // Fetch user balance when session is available
  useEffect(() => {
    if (session?.user) {
      fetchUserBalance();
    }
  }, [session]);

  // Set up Ably for real-time auction updates
  const { isConnected, error: pusherConnectionError } = useAblyAuction({
    auctionId,
    onNewBid: (bid: any) => {
      console.log('New bid received:', bid);
      
      // Store the latest bid
      setAnimationState(prev => ({ ...prev, latestBid: bid }));
      
      // Check if current user is being outbid
      const currentBids = auction?.bids || [];
      const currentUserId = session?.user?.id;
      
      if (currentBids.length > 0) {
        const lastBidder = currentBids[currentBids.length - 1].user;
        setAnimationState(prev => ({
          ...prev,
          previousBidder: lastBidder?.username || lastBidder?.name || 'Anonymous'
        }));
        
        // If the last bidder was the current user and they're being outbid
        const lastBidderId = (lastBidder as any)?._id || (lastBidder as any)?.id;
        if (lastBidderId === currentUserId && bid.user.id !== currentUserId) {
          setAnimationState(prev => ({ ...prev, isOutbid: true }));
          
          // Reset outbid state after animation completes
          setTimeout(() => {
            setAnimationState(prev => ({ ...prev, isOutbid: false }));
          }, 3000);
        }
      }
      
      // Trigger animation
      setAnimationState(prev => ({ ...prev, newBidReceived: true }));
      
      // Reset animation state after it completes
      setTimeout(() => {
        setAnimationState(prev => ({ ...prev, newBidReceived: false }));
      }, 1500);
      
      // Update auction with new bid
      setAuction((prevAuction: Auction | null) => {
        if (!prevAuction) return prevAuction;
        
        // Update the current price
        const updatedAuction = {
          ...prevAuction,
          currentPrice: bid.amount,
          bids: [...prevAuction.bids, bid]
        };
        
        // Update bid amount suggestion
        const minIncrement = Math.max(1, Math.floor(bid.amount * 0.05)); // 5% or at least $1
        setBiddingState(prev => ({
          ...prev,
          bidAmount: bid.amount + minIncrement
        }));
        
        return updatedAuction;
      });
    },
    onAuctionUpdate: (update) => {
      console.log('Auction update received:', update);
      
      setAuction((prevAuction: Auction | null) => {
        if (!prevAuction) return prevAuction;
        
        // Don't override the bids array if it contains only user IDs
        const updatedAuction = { ...prevAuction };
        
        // Update other properties
        if (update.currentPrice) updatedAuction.currentPrice = update.currentPrice;
        if (update.status) updatedAuction.status = update.status;
        if (update.winner) {
          // Handle ID mapping for winner object
          const winner = update.winner as any;
          updatedAuction.winner = {
            _id: winner._id || winner.id,
            username: winner.username,
            name: winner.name
          };
        }
        
        // Only update bids if they contain full user objects
        if (update.bids && update.bids.length > 0 && 
            (typeof update.bids[0].user !== 'string' && 
             (update.bids[0].user.username || update.bids[0].user.name))) {
          updatedAuction.bids = update.bids;
        }
        
        return updatedAuction;
      });
    }
  });
  
  // Update pusher error state
  useEffect(() => {
    if (pusherConnectionError) {
      setPusherError(pusherConnectionError);
    }
  }, [pusherConnectionError]);

  // Update time left and countdown
  useEffect(() => {
    if (!auction) return;
    
    const isPending = auction.status === 'pending';
    const targetTime = isPending ? new Date(auction.startTime) : new Date(auction.endTime);
    
    const updateTimeLeft = () => {
      if (isPast(targetTime)) {
        if (isPending) {
          setTimeLeft('Auction should start');
        } else {
          setTimeLeft('Auction ended');
        }
        setCountdown({days: 0, hours: 0, minutes: 0, seconds: 0});
        return;
      }
      
      if (isPending) {
        setTimeLeft(formatDistanceToNow(targetTime, { addSuffix: true }));
      } else {
        setTimeLeft(formatDistanceToNow(targetTime, { addSuffix: true }));
      }
      
      // Calculate precise countdown
      const now = new Date();
      const totalSeconds = Math.max(0, differenceInSeconds(targetTime, now));
      
      const days = Math.floor(totalSeconds / (24 * 60 * 60));
      const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
      const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
      const seconds = Math.floor(totalSeconds % 60);
      
      setCountdown({days, hours, minutes, seconds});
    };
    
    updateTimeLeft();
    const interval = setInterval(updateTimeLeft, 1000);
    
    return () => clearInterval(interval);
  }, [auction]);

  // Check if user has previous bids on this auction
  const checkIfFirstBid = () => {
    if (!auction || !session?.user?.id) return true;
    
    const userBids = auction.bids.filter(bid => {
      const bidUserId = (bid.user as any)._id || (bid.user as any).id;
      return bidUserId === session.user?.id;
    });
    
    return userBids.length === 0;
  };

  // Handle bid submission
  const handleBidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!session) {
      router.push(`/auth/signin?callbackUrl=/auctions/${auctionId}`);
      return;
    }
    
    if (!auction) return;
    
    // Validate bid amount
    if (biddingState.bidAmount <= auction.currentPrice) {
      setBiddingState(prev => ({
        ...prev,
        bidError: 'Bid must be higher than current price'
      }));
      return;
    }

    // Check if this is the user's first bid and show deposit warning
    const isFirstBid = checkIfFirstBid();
    if (isFirstBid) {
      await fetchUserBalance(); // Refresh balance before showing popup
      setShowDepositWarning(true);
      return;
    }

    // If not first bid, proceed directly
    await placeBid();
  };

  // Place the actual bid
  const placeBid = async () => {
    setBiddingState(prev => ({
      ...prev,
      isSubmitting: true,
      bidError: null,
      bidSuccess: false,
    }));
    
    try {
      // Place bid via REST API
      console.log('Placing bid via REST API');
      const response = await fetch(`/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: biddingState.bidAmount,
        }),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to place bid');
      }
      
      const data = await response.json();
      setBiddingState(prev => ({ ...prev, bidSuccess: true }));
      
      // Update auction with new bid
      setAuction((prevAuction: Auction | null) => {
        if (!prevAuction) return prevAuction;
        return {
          ...prevAuction,
          currentPrice: data.currentPrice,
        };
      });

      // Refresh user balance if deposit was paid using context
      if (data.depositPaid) {
        await refreshBalance();
      }
      
      // Clear success message after a few seconds
      setTimeout(() => {
        setBiddingState(prev => ({ ...prev, bidSuccess: false }));
      }, 3000);
    } catch (err: any) {
      console.error('Error placing bid:', err);
      setBiddingState(prev => ({
        ...prev,
        bidError: err.message || 'An error occurred while placing bid'
      }));
    } finally {
      setBiddingState(prev => ({ ...prev, isSubmitting: false }));
    }
  };

  // Handle deposit warning confirmation
  const handleDepositConfirm = async () => {
    setShowDepositWarning(false);
    await placeBid();
  };

  // Handle deposit warning cancellation
  const handleDepositCancel = () => {
    setShowDepositWarning(false);
  };

  // Handle auction status update (for seller)
  const handleStatusUpdate = async (newStatus: 'active' | 'completed' | 'cancelled') => {
    if (!auction || !session) return;
    
    try {
      const response = await fetch(`/api/auctions/${auctionId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: newStatus,
        }),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update auction status');
      }
      
      const updatedAuction = await response.json();
      setAuction(updatedAuction);
    } catch (err: any) {
      setError(err.message || 'An error occurred while updating auction status');
    }
  };

  const handleBidAmountChange = (amount: number) => {
    setBiddingState(prev => ({ ...prev, bidAmount: amount }));
  };

  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return <ErrorState error={error} />;
  }

  if (!auction) {
    return <NotFoundState />;
  }

  const isOwner = session?.user?.id === auction.seller?._id;
  const isActive = auction.status === 'active';
  const isPending = auction.status === 'pending';
  const isCompleted = auction.status === 'completed';
  const isCancelled = auction.status === 'cancelled';
  const hasEnded = isPast(new Date(auction.endTime));

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-gradient-to-b from-gray-900/70 to-gray-800/50 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-700/50 shadow-[0_0_30px_rgba(59,130,246,0.2)]">
        {pusherError && (
          <div className="bg-yellow-900/30 border-l-4 border-yellow-500 text-yellow-300 p-4 m-4 rounded-md">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p>Real-time updates may be delayed: {pusherError}</p>
            </div>
          </div>
        )}
        
        <AuctionHeader
          auction={auction}
          countdown={countdown}
          isActive={isActive}
          hasEnded={hasEnded}
        />
        
        <div className="p-8 text-gray-300">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <BakuganInfo auction={auction} />

            <div className="md:col-span-1">
              <BiddingPanel
                auction={auction}
                biddingState={biddingState}
                animationState={animationState}
                isOwner={isOwner}
                isActive={isActive}
                isPending={isPending}
                isCompleted={isCompleted}
                isCancelled={isCancelled}
                hasEnded={hasEnded}
                onBidSubmit={handleBidSubmit}
                onBidAmountChange={handleBidAmountChange}
                onStatusUpdate={handleStatusUpdate}
              />
              
              <BidHistory
                auction={auction}
                animationState={animationState}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Deposit Warning Popup */}
      <DepositWarningPopup
        isOpen={showDepositWarning}
        bidAmount={biddingState.bidAmount}
        depositAmount={biddingState.bidAmount * 0.1}
        userBalance={userBalance}
        onConfirm={handleDepositConfirm}
        onCancel={handleDepositCancel}
        isSubmitting={biddingState.isSubmitting}
      />
    </div>
  );
};

export default AuctionDetail;

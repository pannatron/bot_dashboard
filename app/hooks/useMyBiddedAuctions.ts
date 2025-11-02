'use client';

import { useEffect, useState, useCallback } from 'react';
import { AUCTIONS_CHANNEL, BID_EVENT, AUCTION_UPDATE_EVENT, AUCTION_STATUS_UPDATE_EVENT } from '@/app/lib/ably';
import { ablyManager } from '@/app/lib/ably-manager';
import { Auction } from '@/app/types/auction';
import { useOptimizedSession } from './useOptimizedSession';

interface UseMyBiddedAuctionsReturn {
  myBiddedAuctions: Auction[];
  loading: boolean;
  error: string | null;
  isConnected: boolean;
  refetch: () => void;
}

interface UseMyBiddedAuctionsProps {
  enabled?: boolean; // Allow conditional subscription
}

export const useMyBiddedAuctions = ({ enabled = true }: UseMyBiddedAuctionsProps = {}): UseMyBiddedAuctionsReturn => {
  const [myBiddedAuctions, setMyBiddedAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { user } = useOptimizedSession();

  // Fetch my bidded auctions from API
  const fetchMyBiddedAuctions = useCallback(async () => {
    if (!user) {
      setMyBiddedAuctions([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/auctions/my-bids');
      if (!response.ok) {
        throw new Error('Failed to fetch my bidded auctions');
      }
      
      const data = await response.json();
      setMyBiddedAuctions(data.auctions || []);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching my bidded auctions:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Update auction in the list
  const updateAuction = useCallback((auctionId: string, updates: Partial<Auction>) => {
    setMyBiddedAuctions(prev => 
      prev.map(auction => 
        auction._id === auctionId 
          ? { ...auction, ...updates }
          : auction
      )
    );
  }, []);

  // Remove auction from my bidded list (when completed/cancelled)
  const removeAuction = useCallback((auctionId: string) => {
    setMyBiddedAuctions(prev => 
      prev.filter(auction => auction._id !== auctionId)
    );
  }, []);

  // Add new auction to my bidded list (when I place a bid)
  const addAuction = useCallback((auction: Auction) => {
    if (!user) return;
    
    // Check if I have bids in this auction
    const userHasBids = auction.bids?.some((bid: any) => {
      const bidUserId = bid.user?._id || bid.user?.id || bid.user;
      return bidUserId === user.id;
    });

    if (userHasBids) {
      setMyBiddedAuctions(prev => {
        // Check if auction already exists
        const exists = prev.some(a => a._id === auction._id);
        if (exists) return prev;
        
        return [...prev, auction];
      });
    }
  }, [user]);

  // Check if a bid is from current user
  const isBidFromCurrentUser = useCallback((bid: any) => {
    if (!user) return false;
    const bidUserId = bid.user?._id || bid.user?.id || bid.user;
    return bidUserId === user.id;
  }, [user]);

  useEffect(() => {
    // Only fetch if user is available
    if (user) {
      fetchMyBiddedAuctions();
    } else {
      setMyBiddedAuctions([]);
      setLoading(false);
    }
  }, [user, fetchMyBiddedAuctions]);

  useEffect(() => {
    if (!user) return;

    // Only subscribe if enabled
    if (!enabled) {
      console.log('🚫 My bidded auctions subscription disabled');
      return;
    }

    console.log('🔌 Setting up my bidded auctions subscription...');
    const subscriberId = `my-bidded-auctions-${user.id}`;

    // Handle new bids
    const handleBidEvent = (data: { auctionId: string; bid: any; currentPrice: number; auction?: Auction }) => {
      const { auctionId, bid, currentPrice, auction } = data;
      
      // If this is my bid, add the auction to my list if not already there
      if (isBidFromCurrentUser(bid) && auction) {
        addAuction(auction);
      }
      
      // Update the auction if it's in my bidded list
      updateAuction(auctionId, {
        currentPrice: currentPrice,
        bids: [bid] // Add the new bid to the beginning
      });
    };

    // Handle auction updates
    const handleAuctionUpdate = (data: { auctionId: string; auction: Auction }) => {
      const { auctionId, auction } = data;
      
      if (auction.status === 'active') {
        // Check if I have bids in this auction
        const userHasBids = auction.bids?.some((bid: any) => isBidFromCurrentUser(bid));
        
        if (userHasBids) {
          updateAuction(auctionId, auction);
        } else {
          // Remove from my list if I no longer have bids
          removeAuction(auctionId);
        }
      } else {
        // Remove from my list if auction is no longer active
        removeAuction(auctionId);
      }
    };

    // Handle auction status updates
    const handleStatusUpdate = (data: { auctionId: string; status: string; auction?: Auction }) => {
      const { auctionId, status, auction } = data;
      
      if (status === 'active' && auction) {
        // Check if I have bids in this auction
        const userHasBids = auction.bids?.some((bid: any) => isBidFromCurrentUser(bid));
        if (userHasBids) {
          addAuction(auction);
        }
      } else if (status === 'completed' || status === 'cancelled') {
        removeAuction(auctionId);
      }
    };

    // Subscribe using the manager
    const unsubscribeBid = ablyManager.subscribe(
      AUCTIONS_CHANNEL,
      BID_EVENT,
      handleBidEvent,
      `${subscriberId}-bid`
    );

    const unsubscribeUpdate = ablyManager.subscribe(
      AUCTIONS_CHANNEL,
      AUCTION_UPDATE_EVENT,
      handleAuctionUpdate,
      `${subscriberId}-update`
    );

    const unsubscribeStatus = ablyManager.subscribe(
      AUCTIONS_CHANNEL,
      AUCTION_STATUS_UPDATE_EVENT,
      handleStatusUpdate,
      `${subscriberId}-status`
    );

    // Handle connection state changes
    const unsubscribeConnection = ablyManager.onConnectionChange((connected: boolean) => {
      setIsConnected(connected);
      if (!connected) {
        setError('Connection lost');
      } else {
        setError(null);
      }
    });

    // Cleanup
    return () => {
      console.log('🧹 Cleaning up my bidded auctions subscription');
      unsubscribeBid();
      unsubscribeUpdate();
      unsubscribeStatus();
      unsubscribeConnection();
    };
  }, [enabled, user, updateAuction, removeAuction, addAuction, isBidFromCurrentUser]);

  return {
    myBiddedAuctions,
    loading,
    error,
    isConnected,
    refetch: fetchMyBiddedAuctions
  };
};

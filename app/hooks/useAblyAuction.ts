'use client';

import { useEffect, useState } from 'react';
import { getAuctionChannelName, BID_EVENT, AUCTION_UPDATE_EVENT } from '@/app/lib/ably';
import { ablyManager } from '@/app/lib/ably-manager';

interface Bid {
  user: {
    id: string;
    username?: string;
    name?: string;
  };
  amount: number;
  timestamp: Date;
}

interface AuctionUpdate {
  currentPrice?: number;
  bids?: Bid[];
  status?: 'pending' | 'active' | 'completed' | 'cancelled';
  winner?: {
    id: string;
    username?: string;
    name?: string;
  };
}

interface UseAblyAuctionProps {
  auctionId: string;
  onNewBid?: (bid: Bid) => void;
  onAuctionUpdate?: (update: AuctionUpdate) => void;
}

export const useAblyAuction = ({
  auctionId,
  onNewBid,
  onAuctionUpdate,
}: UseAblyAuctionProps) => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auctionId) return;

    try {
      console.log('🔌 Setting up auction-specific subscription for:', auctionId);
      const channelName = getAuctionChannelName(auctionId);
      const subscriberId = `auction-detail-${auctionId}`;

      // Subscribe using the manager
      const unsubscribeBid = ablyManager.subscribe(
        channelName,
        BID_EVENT,
        (data: Bid) => {
          if (onNewBid) {
            onNewBid(data);
          }
        },
        `${subscriberId}-bid`
      );

      const unsubscribeUpdate = ablyManager.subscribe(
        channelName,
        AUCTION_UPDATE_EVENT,
        (data: AuctionUpdate) => {
          if (onAuctionUpdate) {
            onAuctionUpdate(data);
          }
        },
        `${subscriberId}-update`
      );

      // Handle connection state changes
      const unsubscribeConnection = ablyManager.onConnectionChange((connected) => {
        setIsConnected(connected);
        if (!connected) {
          setError('Connection lost');
        } else {
          setError(null);
        }
      });

      // Cleanup function
      return () => {
        console.log('🧹 Cleaning up auction-specific subscription for:', auctionId);
        unsubscribeBid();
        unsubscribeUpdate();
        unsubscribeConnection();
      };
    } catch (err: any) {
      setError(`Failed to initialize Ably: ${err.message}`);
      console.error('Ably initialization error:', err);
      return () => {};
    }
  }, [auctionId, onNewBid, onAuctionUpdate]);

  return {
    isConnected,
    error,
  };
};

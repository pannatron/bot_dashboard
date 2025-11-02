'use client';

import { useState, useEffect, useRef } from 'react';
import { Auction } from '@/app/types/auction';
import { useSession } from 'next-auth/react';
import { ablyManager } from '@/app/lib/ably-manager';
import { AUCTIONS_CHANNEL, AUCTION_STATUS_UPDATE_EVENT } from '@/app/lib/ably';

interface UseAuctionsResult {
  auctions: Auction[];
  loading: boolean;
  error: string | null;
}

// Cache for storing auction data
const auctionCache = new Map<string, { data: Auction[]; timestamp: number }>();
const CACHE_DURATION = 30000; // 30 seconds cache

export const useAuctions = (): UseAuctionsResult => {
  const { data: session } = useSession();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const fetchAuctions = async () => {
      try {
        // Cancel previous request if still pending
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        
        // Create new abort controller
        abortControllerRef.current = new AbortController();
        
        setLoading(true);
        setError(null);
        
        // Check cache first
        const cacheKey = 'auctions_active_pending';
        const cached = auctionCache.get(cacheKey);
        const now = Date.now();
        
        if (cached && (now - cached.timestamp) < CACHE_DURATION) {
          setAuctions(cached.data);
          setLoading(false);
          return;
        }
        
        // Fetch active and pending auctions
        const [activeResponse, pendingResponse] = await Promise.all([
          fetch('/api/auctions?status=active&limit=20&page=1', {
            signal: abortControllerRef.current.signal,
            headers: {
              'Cache-Control': 'max-age=30',
            }
          }),
          fetch('/api/auctions?status=pending&limit=20&page=1', {
            signal: abortControllerRef.current.signal,
            headers: {
              'Cache-Control': 'max-age=30',
            }
          })
        ]);
        
        if (!activeResponse.ok || !pendingResponse.ok) {
          throw new Error('Failed to fetch auctions');
        }
        
        const [activeData, pendingData] = await Promise.all([
          activeResponse.json(),
          pendingResponse.json()
        ]);
        
        // Combine auctions: active first, then pending
        const combinedAuctions = [
          ...(activeData.auctions || []),
          ...(pendingData.auctions || [])
        ];
        
        // Cache the result
        auctionCache.set(cacheKey, {
          data: combinedAuctions,
          timestamp: now
        });
        
        setAuctions(combinedAuctions);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'An error occurred while fetching auctions');
        }
      } finally {
        setLoading(false);
      }
    };
    
    fetchAuctions();
    
    // Subscribe to Pusher channel for auction status updates using the manager
    const handleAuctionStatusUpdate = (data: any) => {
      console.log('Auction status update received:', data);
      // Clear cache and refetch auctions when status changes
      auctionCache.clear();
      fetchAuctions();
    };
    
    const subscriberId = `auctions-list-${session?.user?.id || 'anonymous'}`;
    const unsubscribe = ablyManager.subscribe(
      AUCTIONS_CHANNEL,
      AUCTION_STATUS_UPDATE_EVENT,
      handleAuctionStatusUpdate,
      subscriberId
    );
    
    // Cleanup function
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      // Unsubscribe from Pusher channel
      unsubscribe();
    };
  }, [session]);

  return { auctions, loading, error };
};

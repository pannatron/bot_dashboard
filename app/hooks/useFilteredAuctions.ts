'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Auction } from '@/app/types/auction';
import { useSession } from 'next-auth/react';
import { AuctionFilters } from '@/app/components/AuctionFilters';

interface UseFilteredAuctionsResult {
  auctions: Auction[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

// Cache for storing auction data
const auctionCache = new Map<string, { data: Auction[]; timestamp: number }>();
const CACHE_DURATION = 30000; // 30 seconds cache

export const useFilteredAuctions = (filters: AuctionFilters): UseFilteredAuctionsResult => {
  const { data: session } = useSession();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchAuctions = useCallback(async () => {
    try {
      // Cancel previous request if still pending
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      // Create new abort controller
      abortControllerRef.current = new AbortController();
      
      setLoading(true);
      setError(null);
      
      // Build query parameters
      const params = new URLSearchParams();
      
      // Add status filter - if no status specified, get both active and pending
      if (filters.status) {
        params.append('status', filters.status);
      }
      
      // Add pagination
      params.append('limit', '50');
      params.append('page', '1');
      
      // Generate cache key
      const cacheKey = `auctions_${JSON.stringify(filters)}`;
      const cached = auctionCache.get(cacheKey);
      const now = Date.now();
      
      if (cached && (now - cached.timestamp) < CACHE_DURATION) {
        setAuctions(cached.data);
        setLoading(false);
        return;
      }
      
      // Fetch auctions
      let fetchPromises: Promise<Response>[] = [];
      
      if (!filters.status) {
        // Fetch both active and pending if no status filter
        fetchPromises = [
          fetch(`/api/auctions?status=active&limit=25&page=1`, {
            signal: abortControllerRef.current.signal,
            headers: { 'Cache-Control': 'max-age=30' }
          }),
          fetch(`/api/auctions?status=pending&limit=25&page=1`, {
            signal: abortControllerRef.current.signal,
            headers: { 'Cache-Control': 'max-age=30' }
          })
        ];
      } else {
        // Fetch specific status
        fetchPromises = [
          fetch(`/api/auctions?${params.toString()}`, {
            signal: abortControllerRef.current.signal,
            headers: { 'Cache-Control': 'max-age=30' }
          })
        ];
      }
      
      const responses = await Promise.all(fetchPromises);
      
      // Check if all responses are ok
      for (const response of responses) {
        if (!response.ok) {
          throw new Error('Failed to fetch auctions');
        }
      }
      
      const dataPromises = responses.map(response => response.json());
      const dataResults = await Promise.all(dataPromises);
      
      // Combine auctions from all responses
      let combinedAuctions: Auction[] = [];
      for (const data of dataResults) {
        combinedAuctions = [...combinedAuctions, ...(data.auctions || [])];
      }
      
      // Apply client-side filters
      let filteredAuctions = combinedAuctions;
      
      // Filter by search (Bakugan name)
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        filteredAuctions = filteredAuctions.filter(auction => {
          const bakugan = auction.bakugan as any;
          if (bakugan && bakugan.names) {
            return bakugan.names.some((name: string) => 
              name.toLowerCase().includes(searchLower)
            );
          }
          return false;
        });
      }
      
      // Filter by element
      if (filters.element) {
        filteredAuctions = filteredAuctions.filter(auction => {
          const bakugan = auction.bakugan as any;
          return bakugan && bakugan.element === filters.element;
        });
      }
      
      // Filter by series
      if (filters.series) {
        filteredAuctions = filteredAuctions.filter(auction => {
          const bakugan = auction.bakugan as any;
          return bakugan && bakugan.series === filters.series;
        });
      }
      
      // Sort auctions: active first, then pending, then by start time
      filteredAuctions.sort((a, b) => {
        // Status priority: active > pending > others
        const statusPriority = { active: 3, pending: 2, completed: 1, cancelled: 0 };
        const aPriority = statusPriority[a.status as keyof typeof statusPriority] || 0;
        const bPriority = statusPriority[b.status as keyof typeof statusPriority] || 0;
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        
        // If same status, sort by start time (newest first)
        return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
      });
      
      // Cache the result
      auctionCache.set(cacheKey, {
        data: filteredAuctions,
        timestamp: now
      });
      
      setAuctions(filteredAuctions);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'An error occurred while fetching auctions');
      }
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const refetch = useCallback(() => {
    // Clear cache for current filters
    const cacheKey = `auctions_${JSON.stringify(filters)}`;
    auctionCache.delete(cacheKey);
    fetchAuctions();
  }, [filters, fetchAuctions]);

  useEffect(() => {
    fetchAuctions();
    
    // Cleanup function
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchAuctions]);

  return { auctions, loading, error, refetch };
};

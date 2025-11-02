'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Auction } from '@/app/types/auction';
import { useSession } from 'next-auth/react';
import { AuctionFilters } from '@/app/components/AuctionFilters';

interface UsePaginatedAuctionsResult {
  auctions: Auction[];
  loading: boolean;
  error: string | null;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  itemsPerPage: number;
  setPage: (page: number) => void;
  setItemsPerPage: (limit: number) => void;
  refetch: () => void;
}

// Cache for storing auction data
const auctionCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_DURATION = 30000; // 30 seconds cache

export const usePaginatedAuctions = (filters: AuctionFilters): UsePaginatedAuctionsResult => {
  const { data: session } = useSession();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [itemsPerPage, setItemsPerPageState] = useState(6);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchAuctions = useCallback(async (page: number = 1, limit: number = itemsPerPage) => {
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
      params.append('limit', limit.toString());
      params.append('page', page.toString());
      
      // Generate cache key
      const cacheKey = `auctions_paginated_${JSON.stringify(filters)}_page_${page}_limit_${limit}`;
      const cached = auctionCache.get(cacheKey);
      const now = Date.now();
      
      if (cached && (now - cached.timestamp) < CACHE_DURATION) {
        const { auctions: cachedAuctions, totalCount: cachedTotal } = cached.data;
        setAuctions(cachedAuctions);
        setTotalCount(cachedTotal);
        setTotalPages(Math.ceil(cachedTotal / limit));
        setCurrentPage(page);
        setLoading(false);
        return;
      }
      
      // Add filters to params for backend processing
      if (filters.search) {
        params.append('search', filters.search);
      }
      if (filters.element) {
        params.append('element', filters.element);
      }
      if (filters.series) {
        params.append('series', filters.series);
      }
      
      // Single API call - let backend handle all filtering and sorting
      const response = await fetch(`/api/auctions?${params.toString()}`, {
        signal: abortControllerRef.current.signal,
        headers: { 'Cache-Control': 'max-age=30' }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch auctions');
      }
      
      const data = await response.json();
      const auctions = data.auctions || [];
      const total = data.totalCount || 0;
      
      // Cache the result
      auctionCache.set(cacheKey, {
        data: { auctions, totalCount: total },
        timestamp: now
      });
      
      setAuctions(auctions);
      setTotalCount(total);
      setTotalPages(Math.ceil(total / limit));
      setCurrentPage(page);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'An error occurred while fetching auctions');
      }
    } finally {
      setLoading(false);
    }
  }, [filters, itemsPerPage]);

  const setPage = useCallback((page: number) => {
    if (page >= 1 && page <= totalPages) {
      fetchAuctions(page, itemsPerPage);
    }
  }, [fetchAuctions, totalPages, itemsPerPage]);

  const setItemsPerPage = useCallback((limit: number) => {
    setItemsPerPageState(limit);
    setCurrentPage(1); // Reset to first page when changing items per page
    fetchAuctions(1, limit);
  }, [fetchAuctions]);

  const refetch = useCallback(() => {
    // Clear all cache entries for current filters
    const filterKey = JSON.stringify(filters);
    const keysToDelete: string[] = [];
    auctionCache.forEach((_, key) => {
      if (key.includes(filterKey)) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach(key => auctionCache.delete(key));
    fetchAuctions(currentPage, itemsPerPage);
  }, [filters, currentPage, itemsPerPage, fetchAuctions]);

  useEffect(() => {
    setCurrentPage(1); // Reset to first page when filters change
    fetchAuctions(1, itemsPerPage);
    
    // Cleanup function
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchAuctions]);

  const hasNextPage = currentPage < totalPages;
  const hasPrevPage = currentPage > 1;

  return { 
    auctions, 
    loading, 
    error, 
    currentPage, 
    totalPages, 
    totalCount,
    hasNextPage,
    hasPrevPage,
    itemsPerPage,
    setPage, 
    setItemsPerPage,
    refetch 
  };
};

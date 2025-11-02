'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';

interface FavoriteItem {
  favoriteId: string;
  addedAt: string;
  notes?: string;
  bakugan: any;
}

interface PortfolioItem {
  portfolioId: string;
  addedAt: string;
  notes?: string;
  quantity: number;
  bakugan: any;
}

interface UserDataState {
  favoriteItems: FavoriteItem[];
  portfolioItems: PortfolioItem[];
  priceHistories: Record<string, any[]>;
  loading: boolean;
  error: string | null;
  lastFetch: number | null;
}

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes cache
const STALE_WHILE_REVALIDATE_DURATION = 30 * 1000; // 30 seconds stale-while-revalidate

export function useUserData() {
  const { data: session, status } = useSession();
  const [state, setState] = useState<UserDataState>({
    favoriteItems: [],
    portfolioItems: [],
    priceHistories: {},
    loading: false,
    error: null,
    lastFetch: null,
  });
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const fetchPromiseRef = useRef<Promise<void> | null>(null);

  const fetchUserData = useCallback(async (force = false) => {
    if (status !== 'authenticated') return;

    // Check if we have fresh data and don't need to force refresh
    const now = Date.now();
    const isFresh = state.lastFetch && (now - state.lastFetch) < CACHE_DURATION;
    const isStale = state.lastFetch && (now - state.lastFetch) > STALE_WHILE_REVALIDATE_DURATION;
    
    if (!force && isFresh) {
      return; // Data is fresh, no need to fetch
    }

    // If data is stale but not too old, fetch in background
    const shouldShowLoading = !state.lastFetch || force;

    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // If there's already a fetch in progress, wait for it
    if (fetchPromiseRef.current && !force) {
      try {
        await fetchPromiseRef.current;
        return;
      } catch (error) {
        // Continue with new fetch if previous one failed
      }
    }

    const fetchPromise = (async () => {
      try {
        if (shouldShowLoading) {
          setState(prev => ({ ...prev, loading: true, error: null }));
        }

        // Fetch both favorites and portfolio data in parallel
        const [favoritesResponse, portfolioResponse] = await Promise.all([
          fetch('/api/favorites/with-price-history', { signal }),
          fetch('/api/portfolio/with-price-history', { signal })
        ]);

        if (signal.aborted) return;

        if (!favoritesResponse.ok || !portfolioResponse.ok) {
          throw new Error('Failed to fetch user data');
        }

        const [favoritesResult, portfolioResult] = await Promise.all([
          favoritesResponse.json(),
          portfolioResponse.json()
        ]);

        if (signal.aborted) return;

        // Add default quantity of 1 if not specified for portfolio items
        const portfolioWithQuantity = portfolioResult.portfolioItems.map((item: any) => ({
          ...item,
          quantity: item.quantity || 1
        }));

        // Merge price histories from both sources
        const mergedPriceHistories = {
          ...favoritesResult.priceHistories,
          ...portfolioResult.priceHistories
        };

        setState({
          favoriteItems: favoritesResult.favoriteItems,
          portfolioItems: portfolioWithQuantity,
          priceHistories: mergedPriceHistories,
          loading: false,
          error: null,
          lastFetch: Date.now(),
        });

      } catch (error: any) {
        if (signal.aborted) return;
        
        console.error('Error fetching user data:', error);
        setState(prev => ({
          ...prev,
          loading: false,
          error: error.message || 'Failed to fetch user data',
        }));
      }
    })();

    fetchPromiseRef.current = fetchPromise;
    await fetchPromise;
    fetchPromiseRef.current = null;
  }, [status, state.lastFetch]);

  // Initial fetch when session is ready
  useEffect(() => {
    if (status === 'authenticated' && !state.lastFetch) {
      fetchUserData();
    }
  }, [status, fetchUserData, state.lastFetch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Auto-refresh when page becomes visible (if data is stale)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && status === 'authenticated') {
        const now = Date.now();
        const isStale = state.lastFetch && (now - state.lastFetch) > STALE_WHILE_REVALIDATE_DURATION;
        if (isStale) {
          fetchUserData();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [status, fetchUserData, state.lastFetch]);

  const refreshData = useCallback(() => {
    return fetchUserData(true);
  }, [fetchUserData]);

  const updateFavoriteItems = useCallback((updater: (items: FavoriteItem[]) => FavoriteItem[]) => {
    setState(prev => ({
      ...prev,
      favoriteItems: updater(prev.favoriteItems)
    }));
  }, []);

  const updatePortfolioItems = useCallback((updater: (items: PortfolioItem[]) => PortfolioItem[]) => {
    setState(prev => ({
      ...prev,
      portfolioItems: updater(prev.portfolioItems)
    }));
  }, []);

  const removeFavoriteItem = useCallback((favoriteId: string) => {
    updateFavoriteItems(items => items.filter(item => item.favoriteId !== favoriteId));
  }, [updateFavoriteItems]);

  const removePortfolioItem = useCallback((portfolioId: string) => {
    updatePortfolioItems(items => items.filter(item => item.portfolioId !== portfolioId));
  }, [updatePortfolioItems]);

  const updatePortfolioQuantity = useCallback((portfolioId: string, quantity: number) => {
    updatePortfolioItems(items => 
      items.map(item => 
        item.portfolioId === portfolioId 
          ? { ...item, quantity } 
          : item
      )
    );
  }, [updatePortfolioItems]);

  const addPortfolioItem = useCallback((newItem: PortfolioItem) => {
    updatePortfolioItems(items => [newItem, ...items]);
  }, [updatePortfolioItems]);

  // Calculate total portfolio value
  const totalValue = state.portfolioItems.reduce((sum, item) => {
    return sum + (item.bakugan?.currentPrice || 0) * (item.quantity || 1);
  }, 0);

  // Check if data is stale
  const isStale = state.lastFetch ? (Date.now() - state.lastFetch) > STALE_WHILE_REVALIDATE_DURATION : false;

  return {
    ...state,
    totalValue,
    isStale,
    refreshData,
    updateFavoriteItems,
    updatePortfolioItems,
    removeFavoriteItem,
    removePortfolioItem,
    updatePortfolioQuantity,
    addPortfolioItem,
  };
}

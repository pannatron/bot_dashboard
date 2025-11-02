'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';

interface UserBalanceContextType {
  balance: number;
  refreshBalance: () => Promise<void>;
  updateBalance: (newBalance: number) => void;
  loading: boolean;
}

const UserBalanceContext = createContext<UserBalanceContextType | undefined>(undefined);

export const useUserBalance = () => {
  const context = useContext(UserBalanceContext);
  if (context === undefined) {
    throw new Error('useUserBalance must be used within a UserBalanceProvider');
  }
  return context;
};

interface UserBalanceProviderProps {
  children: ReactNode;
}

export const UserBalanceProvider: React.FC<UserBalanceProviderProps> = ({ children }) => {
  const { data: session, status } = useSession();
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [initialized, setInitialized] = useState<boolean>(false);
  
  // Cache management
  const lastFetchTime = useRef<number>(0);
  const cachedUserId = useRef<string | null>(null);
  const CACHE_DURATION = 30000; // 30 seconds cache
  
  // Initialize from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedBalance = localStorage.getItem('userBalance');
      const storedTimestamp = localStorage.getItem('userBalanceTimestamp');
      const storedUserId = localStorage.getItem('userBalanceUserId');
      
      if (storedBalance && storedTimestamp && storedUserId) {
        const timestamp = parseInt(storedTimestamp);
        const now = Date.now();
        
        // Use cached data if it's still valid and for the same user
        if (now - timestamp < CACHE_DURATION && storedUserId === session?.user?.id) {
          setBalance(parseInt(storedBalance));
          lastFetchTime.current = timestamp;
          cachedUserId.current = storedUserId;
        }
      }
      setInitialized(true);
    }
  }, [session?.user?.id]);

  const fetchUserBalance = useCallback(async (forceRefresh = false) => {
    if (!session?.user?.id) {
      setBalance(0);
      setLoading(false);
      return;
    }

    const now = Date.now();
    const timeSinceLastFetch = now - lastFetchTime.current;
    const isSameUser = cachedUserId.current === session.user.id;
    
    // Skip fetch if cache is still valid and it's the same user, unless forced
    if (!forceRefresh && isSameUser && timeSinceLastFetch < CACHE_DURATION && balance > 0) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await fetch('/api/user/balance', {
        cache: 'no-store' // Ensure fresh data when we do fetch
      });
      
      if (response.ok) {
        const data = await response.json();
        const newBalance = Math.floor(data.user.balance || 0);
        
        setBalance(newBalance);
        lastFetchTime.current = now;
        cachedUserId.current = session.user.id;
        
        // Store in localStorage for persistence
        if (typeof window !== 'undefined') {
          localStorage.setItem('userBalance', newBalance.toString());
          localStorage.setItem('userBalanceTimestamp', now.toString());
          localStorage.setItem('userBalanceUserId', session.user.id);
        }
      }
    } catch (error) {
      console.error('Error fetching user balance:', error);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id, balance]);

  const refreshBalance = useCallback(async () => {
    await fetchUserBalance(true); // Force refresh
  }, [fetchUserBalance]);

  const updateBalance = useCallback((newBalance: number) => {
    const roundedBalance = Math.floor(newBalance);
    setBalance(roundedBalance);
    
    // Update cache
    if (typeof window !== 'undefined' && session?.user?.id) {
      const now = Date.now();
      localStorage.setItem('userBalance', roundedBalance.toString());
      localStorage.setItem('userBalanceTimestamp', now.toString());
      localStorage.setItem('userBalanceUserId', session.user.id);
      lastFetchTime.current = now;
    }
  }, [session?.user?.id]);

  // Fetch balance when session changes or component initializes
  useEffect(() => {
    if (!initialized) return;
    
    if (status === 'loading') {
      return; // Wait for session to load
    }
    
    if (!session?.user?.id) {
      // User logged out
      setBalance(0);
      setLoading(false);
      cachedUserId.current = null;
      
      // Clear cache
      if (typeof window !== 'undefined') {
        localStorage.removeItem('userBalance');
        localStorage.removeItem('userBalanceTimestamp');
        localStorage.removeItem('userBalanceUserId');
      }
      return;
    }
    
    // Check if user changed
    if (cachedUserId.current && cachedUserId.current !== session.user.id) {
      // User changed, clear old cache and fetch new data
      setBalance(0);
      lastFetchTime.current = 0;
      
      if (typeof window !== 'undefined') {
        localStorage.removeItem('userBalance');
        localStorage.removeItem('userBalanceTimestamp');
        localStorage.removeItem('userBalanceUserId');
      }
    }
    
    fetchUserBalance();
  }, [session?.user?.id, status, initialized, fetchUserBalance]);

  const value: UserBalanceContextType = {
    balance,
    refreshBalance,
    updateBalance,
    loading,
  };

  return (
    <UserBalanceContext.Provider value={value}>
      {children}
    </UserBalanceContext.Provider>
  );
};

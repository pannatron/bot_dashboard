'use client';

import { useEffect, useState, useCallback } from 'react';
import { useOptimizedSession } from './useOptimizedSession';

interface DepositInfo {
  auctionId: string;
  bakuganName: string;
  firstBidAmount: number;
  depositAmount: number; // 10% of first bid
  timestamp: Date;
}

interface UseDepositDataReturn {
  deposits: DepositInfo[];
  totalDeposit: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export const useDepositData = (): UseDepositDataReturn => {
  const [deposits, setDeposits] = useState<DepositInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useOptimizedSession();

  // Calculate deposits from auction data
  const calculateDeposits = useCallback((auctions: any[]) => {
    if (!user || !auctions) return [];

    const depositData: DepositInfo[] = [];

    auctions.forEach(auction => {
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

        depositData.push({
          auctionId: auction._id,
          bakuganName: auction.bakugan.names[0],
          firstBidAmount,
          depositAmount,
          timestamp: new Date(firstBid.timestamp)
        });
      }
    });

    return depositData;
  }, [user]);

  // Fetch my bidded auctions and calculate deposits
  const fetchDeposits = useCallback(async () => {
    if (!user) {
      setDeposits([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/auctions/my-bids');
      if (!response.ok) {
        throw new Error('Failed to fetch auction data');
      }
      
      const data = await response.json();
      const calculatedDeposits = calculateDeposits(data.auctions || []);
      setDeposits(calculatedDeposits);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching deposit data:', err);
    } finally {
      setLoading(false);
    }
  }, [user, calculateDeposits]);

  // Calculate total deposit
  const totalDeposit = deposits.reduce((sum, deposit) => sum + deposit.depositAmount, 0);

  useEffect(() => {
    if (user) {
      fetchDeposits();
    } else {
      setDeposits([]);
      setLoading(false);
    }
  }, [user, fetchDeposits]);

  return {
    deposits,
    totalDeposit,
    loading,
    error,
    refetch: fetchDeposits
  };
};

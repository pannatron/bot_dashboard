'use client';

import { forwardRef, useImperativeHandle } from 'react';
import { useSession } from 'next-auth/react';
import { useUserBalance } from '../contexts/UserBalanceContext';

export interface UserBalanceRef {
  refreshBalance: () => Promise<void>;
  getBalance: () => number;
}

const UserBalance = forwardRef<UserBalanceRef>((props, ref) => {
  const { data: session } = useSession();
  const { balance, refreshBalance, loading } = useUserBalance();

  useImperativeHandle(ref, () => ({
    refreshBalance,
    getBalance: () => balance
  }));

  if (!session?.user || loading) {
    return null;
  }

  // Format balance to remove decimals and ensure smooth display
  const formatBalance = (value: number) => {
    return Math.floor(value || 0).toLocaleString();
  };

  return (
    <div className="flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-3 py-1.5 rounded-lg border border-blue-700/50 backdrop-blur-sm hover:from-blue-900/40 hover:to-blue-800/40 transition-all duration-300">
      <span className="text-sm font-semibold text-blue-300 transition-all duration-200">
        ฿{formatBalance(balance)}
      </span>
    </div>
  );
});

UserBalance.displayName = 'UserBalance';

export default UserBalance;

'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Auction } from '@/app/types/auction';

interface QuickBidPanelProps {
  auction: Auction;
  onBidSuccess?: () => void;
  onClose?: () => void;
}

const QuickBidPanel: React.FC<QuickBidPanelProps> = ({ 
  auction, 
  onBidSuccess,
  onClose 
}) => {
  const { data: session } = useSession();
  const router = useRouter();
  const [bidAmount, setBidAmount] = useState<number>(auction.currentPrice + 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  const userKycStatus = session?.user?.kycStatus;
  const isOwner = session?.user?.id === auction.seller?._id;
  const minimumBid = auction.currentPrice + 0.01;

  // Check if auction is still active and not ended
  const now = new Date();
  const hasEnded = now > new Date(auction.endTime);
  const isActive = auction.status === 'active' && !hasEnded;

  const handleBidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!session) {
      setError('Please sign in to place a bid');
      return;
    }

    if (userKycStatus !== 'approved') {
      setError('KYC verification required before placing bids');
      return;
    }

    if (isOwner) {
      setError('You cannot bid on your own auction');
      return;
    }

    if (!isActive) {
      setError('This auction is not active or has ended');
      return;
    }

    if (bidAmount < minimumBid) {
      setError(`Bid must be at least ฿${minimumBid.toFixed(2)}`);
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/auctions/${auction._id}/bid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: bidAmount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to place bid');
      }

      setSuccess(data.message || 'Bid placed successfully!');
      
      // Call success callback to refresh data
      if (onBidSuccess) {
        onBidSuccess();
      }

      // Auto close after success
      setTimeout(() => {
        if (onClose) {
          onClose();
        }
      }, 2000);

    } catch (err: any) {
      setError(err.message || 'Failed to place bid');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickBidAmount = (increment: number) => {
    setBidAmount(Math.max(minimumBid, auction.currentPrice + increment));
  };

  if (!isActive) {
    return (
      <div className="p-4 bg-gray-800/50 rounded-lg border border-gray-700">
        <div className="text-center text-gray-400">
          <svg className="w-8 h-8 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm">
            {hasEnded ? 'Auction has ended' : 'Auction is not active'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-gradient-to-br from-blue-900/20 to-purple-900/20 rounded-lg border border-blue-500/30">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-blue-300 flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Quick Bid
        </h4>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Current Price Display */}
      <div className="mb-3 p-2 bg-gray-800/50 rounded border border-gray-600">
        <div className="text-xs text-gray-400">Current Price</div>
        <div className="text-lg font-bold text-green-400">
          ฿{auction.currentPrice.toLocaleString()}
        </div>
        <div className="text-xs text-gray-500">
          Minimum bid: ฿{minimumBid.toFixed(2)}
        </div>
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="mb-3 p-2 bg-red-900/30 border border-red-500/50 rounded text-red-300 text-xs">
          <div className="flex items-center gap-2">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            {error}
          </div>
        </div>
      )}

      {success && (
        <div className="mb-3 p-2 bg-green-900/30 border border-green-500/50 rounded text-green-300 text-xs">
          <div className="flex items-center gap-2">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            {success}
          </div>
        </div>
      )}

      {/* KYC Warning */}
      {session && userKycStatus !== 'approved' && (
        <div className="mb-3 p-2 bg-orange-900/30 border border-orange-500/50 rounded text-orange-300 text-xs">
          <div className="flex items-center gap-2">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <p className="font-medium">KYC verification required</p>
              <button 
                onClick={() => router.push('/settings')}
                className="text-orange-200 hover:text-orange-100 underline mt-1"
              >
                Complete verification →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Bid Buttons */}
      <div className="mb-3">
        <div className="text-xs text-gray-400 mb-2">Quick amounts:</div>
        <div className="grid grid-cols-3 gap-2">
          {[1, 5, 10].map((increment) => (
            <button
              key={increment}
              onClick={() => handleQuickBidAmount(increment)}
              disabled={isSubmitting || !session || userKycStatus !== 'approved'}
              className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-white rounded border border-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              +฿{increment}
            </button>
          ))}
        </div>
      </div>

      {/* Bid Form */}
      <form onSubmit={handleBidSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Your Bid Amount
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
              <span className="text-gray-400 text-xs">฿</span>
            </div>
            <input
              type="number"
              min={minimumBid}
              step="0.01"
              value={bidAmount}
              onChange={(e) => setBidAmount(parseFloat(e.target.value) || minimumBid)}
              className="w-full pl-6 pr-2 py-1.5 text-sm bg-gray-800/70 border border-gray-600 rounded focus:ring-blue-500 focus:border-blue-500 text-white"
              required
              disabled={isSubmitting || !session || userKycStatus !== 'approved'}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !session || userKycStatus !== 'approved' || isOwner}
          className={`w-full py-2 px-3 rounded text-white text-sm font-medium transition-colors ${
            isSubmitting || !session || userKycStatus !== 'approved' || isOwner
              ? 'bg-gray-600 cursor-not-allowed'
              : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400'
          }`}
        >
          {isSubmitting ? (
            <div className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Placing Bid...
            </div>
          ) : !session ? (
            'Sign in to bid'
          ) : userKycStatus !== 'approved' ? (
            'KYC Required'
          ) : isOwner ? (
            'Cannot bid on own auction'
          ) : (
            `Place Bid ฿${bidAmount.toLocaleString()}`
          )}
        </button>
      </form>

      {!session && (
        <p className="text-xs text-gray-400 text-center mt-2">
          <button 
            onClick={() => router.push('/auth/signin')}
            className="text-blue-400 hover:text-blue-300 underline"
          >
            Sign in
          </button> to place bids
        </p>
      )}
    </div>
  );
};

export default QuickBidPanel;

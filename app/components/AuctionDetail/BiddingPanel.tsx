import React, { useRef } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Auction, BiddingState, AnimationState } from './types';

interface BiddingPanelProps {
  auction: Auction;
  biddingState: BiddingState;
  animationState: AnimationState;
  isOwner: boolean;
  isActive: boolean;
  isPending: boolean;
  isCompleted: boolean;
  isCancelled: boolean;
  hasEnded: boolean;
  onBidSubmit: (e: React.FormEvent) => void;
  onBidAmountChange: (amount: number) => void;
  onStatusUpdate: (status: 'active' | 'completed' | 'cancelled') => void;
}

const BiddingPanel: React.FC<BiddingPanelProps> = ({
  auction,
  biddingState,
  animationState,
  isOwner,
  isActive,
  isPending,
  isCompleted,
  isCancelled,
  hasEnded,
  onBidSubmit,
  onBidAmountChange,
  onStatusUpdate,
}) => {
  const { data: session } = useSession();
  const router = useRouter();
  const priceRef = useRef<HTMLDivElement>(null);
  const userKycStatus = session?.user?.kycStatus;

  const { bidAmount, bidError, bidSuccess, isSubmitting } = biddingState;
  const { newBidReceived, isOutbid, previousBidder, latestBid } = animationState;

  return (
    <div className="md:col-span-1">
      <div className={`bg-gradient-to-br from-gray-800/80 to-gray-900/80 rounded-xl border p-6 mb-6 relative overflow-hidden shadow-xl
        ${auction.seller?.subscriptionPlan === 'elite' 
          ? 'border-purple-700/50 elite-border-glow' 
          : 'border-gray-700/50'
        }`}>
        <h3 className={`text-xl font-semibold mb-4 border-b pb-2
          ${auction.seller?.subscriptionPlan === 'elite' 
            ? 'text-purple-300 border-purple-700/50 elite-text-glow' 
            : 'text-blue-300 border-gray-700/50'
          }`}>Current Price</h3>
        <div 
          ref={priceRef}
          className={`text-3xl font-bold mb-4 relative z-10
            ${newBidReceived 
              ? 'animate-price-change' 
              : auction.seller?.subscriptionPlan === 'elite' 
                ? 'text-purple-400 elite-text-glow' 
                : 'text-blue-400'
            }
            ${isOutbid ? 'text-red-400' : ''}
          `}
        >
          THB {auction.currentPrice?.toFixed(2)}
          
          {/* Bid animation overlay */}
          {newBidReceived && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="absolute inset-0 bg-yellow-500/20 animate-ping rounded-full"></div>
              <div className="absolute inset-0 bg-yellow-500/10 animate-pulse rounded-full"></div>
            </div>
          )}
        </div>
        
        {/* Price change animation container */}
        {newBidReceived && (
          <div className="absolute inset-0 animate-bid-pulse rounded-lg"></div>
        )}
        
        {/* Outbid animation container */}
        {isOutbid && (
          <div className="absolute inset-0 animate-outbid rounded-lg"></div>
        )}
        
        {/* Outbid notification */}
        {isOutbid && latestBid && (
          <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 px-3 py-2 rounded-md mb-4 text-sm animate-bounce shadow-lg">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p>You've been outbid by {latestBid.user?.username || latestBid.user?.name || 'Anonymous'}!</p>
            </div>
          </div>
        )}
        
        {/* New bid notification */}
        {newBidReceived && previousBidder && !isOutbid && (
          <div className="bg-yellow-900/30 border-l-4 border-yellow-500 text-yellow-300 px-3 py-2 rounded-md mb-4 text-sm animate-fadeIn shadow-lg">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <p>{previousBidder} has been outbid!</p>
            </div>
          </div>
        )}
        
        {bidError && (
          <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 px-3 py-2 rounded-md mb-4 text-sm">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p>{bidError}</p>
            </div>
          </div>
        )}
        
        {bidSuccess && (
          <div className="bg-green-900/30 border-l-4 border-green-500 text-green-300 px-3 py-2 rounded-md mb-4 text-sm">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <p>Bid placed successfully!</p>
            </div>
          </div>
        )}

        {/* KYC Warning */}
        {session && userKycStatus !== 'approved' && isActive && !isOwner && !hasEnded && (
          <div className="bg-orange-900/30 border-l-4 border-orange-500 text-orange-300 px-3 py-2 rounded-md mb-4 text-sm">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="font-medium">KYC Verification Required</p>
                <p className="text-xs mt-1">You need to complete KYC verification before placing bids.</p>
                <Link 
                  href="/settings" 
                  className="text-orange-200 hover:text-orange-100 underline text-xs mt-1 inline-block"
                >
                  Complete KYC verification →
                </Link>
              </div>
            </div>
          </div>
        )}
        
        {isActive && !isOwner && !hasEnded && (
          <form onSubmit={onBidSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Your Bid (THB)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-400 text-sm">THB</span>
                </div>
                <input
                  type="number"
                  min={auction.currentPrice + 0.01}
                  step="0.01"
                  value={bidAmount}
                  onChange={(e) => onBidAmountChange(parseFloat(e.target.value))}
                  className="w-full pl-12 pr-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isSubmitting || !session || userKycStatus !== 'approved'}
              className={`w-full py-3 px-4 rounded-lg text-white font-medium ${
                isSubmitting || !session || userKycStatus !== 'approved'
                  ? 'bg-gray-600 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-md'
              }`}
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white inline-block" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Placing Bid...
                </>
              ) : (
                'Place Bid'
              )}
            </button>
            {!session && (
              <p className="text-sm text-gray-400 text-center">
                Please sign in to place a bid
              </p>
            )}
          </form>
        )}
        
        {isOwner && isPending && (
          <div className="bg-blue-900/30 border-l-4 border-blue-500 text-blue-300 px-3 py-2 rounded-md mb-4 text-sm">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-medium">Auction will start automatically</p>
                <p className="text-xs mt-1">The auction will begin at the scheduled time. No manual action required.</p>
              </div>
            </div>
          </div>
        )}
        
        {isOwner && (isPending || isActive) && (
          <button
            onClick={() => onStatusUpdate('cancelled')}
            className="w-full py-3 px-4 rounded-lg text-white font-medium bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 shadow-md"
          >
            Cancel Auction
          </button>
        )}
        
        {isActive && hasEnded && (
          <div className="bg-yellow-900/30 border-l-4 border-yellow-500 text-yellow-300 px-3 py-2 rounded-md mb-4 text-sm">
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>Auction has ended. Waiting for seller to finalize.</p>
            </div>
          </div>
        )}
        
        {isOwner && isActive && hasEnded && (
          <button
            onClick={() => onStatusUpdate('completed')}
            className="w-full py-3 px-4 rounded-lg text-white font-medium bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-md"
          >
            Complete Auction
          </button>
        )}
        
        {(isCompleted || isCancelled) && (
          <div className={`px-3 py-2 rounded-md mb-4 text-sm ${
            isCompleted ? 'bg-blue-900/30 border-l-4 border-blue-500 text-blue-300' : 'bg-red-900/30 border-l-4 border-red-500 text-red-300'
          }`}>
            <div className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {isCompleted ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                )}
              </svg>
              <p>{isCompleted ? 'This auction has been completed.' : 'This auction has been cancelled.'}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default BiddingPanel;

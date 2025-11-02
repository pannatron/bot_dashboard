import React from 'react';
import { useRouter } from 'next/navigation';
import { Auction, CountdownState } from './types';

interface AuctionHeaderProps {
  auction: Auction;
  countdown: CountdownState;
  isActive: boolean;
  hasEnded: boolean;
}

const AuctionHeader: React.FC<AuctionHeaderProps> = ({ 
  auction, 
  countdown, 
  isActive, 
  hasEnded 
}) => {
  const router = useRouter();
  const bakugan = auction.bakugan;
  const isPending = auction.status === 'pending';
  const isCompleted = auction.status === 'completed';

  // Helper function to format countdown number with leading zero
  const formatCountdownNumber = (num: number): string => {
    return num.toString().padStart(2, '0');
  };

  // Handle back to auctions with refresh
  const handleBackToAuctions = () => {
    router.push('/auctions');
    // Trigger a refresh to fetch latest auction data
    router.refresh();
  };

  return (
    <div className="px-8 py-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-blue-300 mb-2">
            {bakugan?.names?.[0] || 'Bakugan'} <span className="text-white">Auction</span>
          </h1>
          <div className="flex flex-wrap items-center text-sm text-gray-400 gap-3">
            <div className="flex items-center">
              <span className="mr-2">Status: </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                isActive ? 'bg-green-900/50 text-green-300 border border-green-500/30' :
                isPending ? 'bg-yellow-900/50 text-yellow-300 border border-yellow-500/30' :
                isCompleted ? 'bg-blue-900/50 text-blue-300 border border-blue-500/30' :
                'bg-red-900/50 text-red-300 border border-red-500/30'
              }`}>
                {auction.status.charAt(0).toUpperCase() + auction.status.slice(1)}
              </span>
            </div>
            {auction.seller?.subscriptionPlan === 'elite' && (
              <div className="flex items-center">
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-500/30 text-purple-300 border border-purple-500/50 flex items-center elite-badge-shine">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="elite-text-glow">Elite Seller</span>
                </span>
              </div>
            )}
            {auction.seller?.subscriptionPlan === 'pro' && (
              <div className="flex items-center">
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-500/30 text-blue-300 border border-blue-500/50 flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Pro Seller
                </span>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {(isActive && !hasEnded) || isPending ? (
            <div className={`px-4 py-3 rounded-lg border text-center ${
              auction.seller?.subscriptionPlan === 'elite' 
                ? 'bg-purple-900/30 border-purple-700/50 elite-price-highlight' 
                : isPending
                  ? 'bg-yellow-900/20 border-yellow-800/30'
                  : 'bg-blue-900/20 border-blue-800/30'
            }`}>
              <div className={`text-xs mb-2 uppercase tracking-wider font-medium ${
                auction.seller?.subscriptionPlan === 'elite' ? 'text-purple-400' : 
                isPending ? 'text-yellow-400' : 'text-blue-400'
              }`}>
                {isPending ? 'Auction Starts In' : 'Auction Ends In'}
              </div>
              <div className="flex items-center justify-center gap-2 text-white">
                <div className="flex flex-col items-center">
                  <span className={`text-xl font-bold ${
                    auction.seller?.subscriptionPlan === 'elite' ? 'text-purple-300 elite-text-glow' : 
                    isPending ? 'text-yellow-300' : 'text-blue-300'
                  }`}>{formatCountdownNumber(countdown.days)}</span>
                  <span className="text-xs text-gray-400">Days</span>
                </div>
                <span className="text-xl font-bold text-gray-500">:</span>
                <div className="flex flex-col items-center">
                  <span className={`text-xl font-bold ${
                    auction.seller?.subscriptionPlan === 'elite' ? 'text-purple-300 elite-text-glow' : 
                    isPending ? 'text-yellow-300' : 'text-blue-300'
                  }`}>{formatCountdownNumber(countdown.hours)}</span>
                  <span className="text-xs text-gray-400">Hrs</span>
                </div>
                <span className="text-xl font-bold text-gray-500">:</span>
                <div className="flex flex-col items-center">
                  <span className={`text-xl font-bold ${
                    auction.seller?.subscriptionPlan === 'elite' ? 'text-purple-300 elite-text-glow' : 
                    isPending ? 'text-yellow-300' : 'text-blue-300'
                  }`}>{formatCountdownNumber(countdown.minutes)}</span>
                  <span className="text-xs text-gray-400">Min</span>
                </div>
                <span className="text-xl font-bold text-gray-500">:</span>
                <div className="flex flex-col items-center">
                  <span className={`text-xl font-bold animate-pulse ${
                    auction.seller?.subscriptionPlan === 'elite' ? 'text-purple-300 elite-text-glow' : 
                    isPending ? 'text-yellow-300' : 'text-blue-300'
                  }`}>{formatCountdownNumber(countdown.seconds)}</span>
                  <span className="text-xs text-gray-400">Sec</span>
                </div>
              </div>
            </div>
          ) : null}
          
          <button 
            onClick={handleBackToAuctions}
            className="text-white bg-blue-600/30 hover:bg-blue-600/50 px-4 py-3 rounded-lg text-sm font-medium transition-colors border border-blue-500/30 shadow-lg hover:shadow-blue-500/20"
          >
            Back to Auctions
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuctionHeader;

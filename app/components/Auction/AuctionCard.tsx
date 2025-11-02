'use client';

import React from 'react';
import Link from 'next/link';
import { isPast } from 'date-fns';
import { Auction } from '@/app/types/auction';
import AuctionCountdown from './AuctionCountdown';
import ActiveAuctionCountdown from './ActiveAuctionCountdown';
import PendingAuctionCountdown from './PendingAuctionCountdown';

interface AuctionCardProps {
  auction: Auction;
}

const AuctionCard: React.FC<AuctionCardProps> = ({ auction }) => {
  const isActive = auction.status === 'active';
  const isPending = auction.status === 'pending';
  const hasEnded = isPast(new Date(auction.endTime));

  // Determine if the seller has elite status
  const isEliteSeller = auction.seller.subscriptionPlan === 'elite';
  
  return (
    <Link
      href={`/auctions/${auction._id}`}
      className={`rounded-xl overflow-hidden shadow-lg transition-all duration-300 transform hover:scale-[1.02] group
        ${isPending 
          ? 'bg-gradient-to-b from-gray-700/30 to-gray-800/30 border border-gray-600/30 hover:shadow-[0_0_10px_rgba(156,163,175,0.2)] opacity-75'
          : isEliteSeller 
            ? 'bg-gradient-to-b from-purple-900/50 to-purple-950/50 border-2 border-purple-500/50 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] elite-border-glow' 
            : 'bg-gradient-to-b from-gray-800/50 to-gray-900/50 border border-gray-700/50 hover:shadow-[0_0_15px_rgba(59,130,246,0.2)]'
        }`}
    >
      <div className={`relative h-48 flex items-center justify-center p-4 
        ${isPending 
          ? 'bg-gray-700/20' 
          : isEliteSeller 
            ? 'bg-purple-900/20 elite-image-container' 
            : 'bg-black/30'}`}>
        {auction.bakugan?.imageUrl ? (
          <img
            src={auction.bakugan.imageUrl}
            alt={auction.bakugan.names[0]}
            className={`h-full w-full object-contain transition-transform duration-300 
              ${isEliteSeller ? 'group-hover:scale-110 elite-3d-float' : 'group-hover:scale-105'}`}
          />
        ) : (
          <div className="text-gray-400 flex items-center justify-center h-full">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
          {isEliteSeller && (
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-500/30 text-purple-300 border border-purple-500/50 flex items-center elite-badge-shine">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="elite-text-glow">Elite</span>
            </span>
          )}
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium ${
              auction.status === 'active'
                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                : auction.status === 'pending'
                ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                : 'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}
          >
            {auction.status.charAt(0).toUpperCase() + auction.status.slice(1)}
          </span>
        </div>
        
        {/* Add sparkle effect for elite sellers */}
        {isEliteSeller && (
          <div className="absolute inset-0 elite-sparkle pointer-events-none"></div>
        )}
      </div>
      <div className="p-4">
        <h2 className={`text-lg font-semibold mb-1 transition-colors
          ${isPending 
            ? 'text-gray-400 group-hover:text-gray-300'
            : isEliteSeller 
              ? 'text-purple-300 group-hover:text-purple-200 elite-text-glow' 
              : 'text-white group-hover:text-blue-300'}`}>
          {auction.bakugan?.names[0] || 'Bakugan'}
        </h2>
        <p className="text-sm text-gray-400 mb-3">
          {auction.bakugan?.element} | {auction.bakugan?.size}
        </p>
        <div className={`flex justify-between items-center mb-3 p-2 rounded-lg border
          ${isPending 
            ? 'bg-gray-700/20 border-gray-600/30'
            : isEliteSeller 
              ? 'bg-purple-900/30 border-purple-700/50 elite-price-highlight' 
              : 'bg-blue-900/20 border-blue-800/30'}`}>
          <span className="text-sm text-gray-300">Current Bid:</span>
          <span className={`text-lg font-bold ${
            isPending 
              ? 'text-gray-400'
              : isEliteSeller 
                ? 'text-purple-300' 
                : 'text-blue-400'
          }`}>
            THB {auction.currentPrice.toFixed(2)}
          </span>
        </div>
        {/* Total Bids */}
        <div className="flex justify-between items-center mb-3 text-sm text-gray-400">
          <span className="flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
            </svg>
            Total Bids:
          </span>
          <span className={`font-medium ${isEliteSeller ? 'text-purple-400' : 'text-blue-400'}`}>
            {auction.bids.length}
          </span>
        </div>
        
        {/* Auction Time Display */}
        {isPending ? (
          <PendingAuctionCountdown startTime={auction.startTime} endTime={auction.endTime} isElite={isEliteSeller} />
        ) : isActive && !hasEnded ? (
          <ActiveAuctionCountdown endTime={auction.endTime} isElite={isEliteSeller} />
        ) : (
          <AuctionCountdown endTime={auction.endTime} status={auction.status} isElite={isEliteSeller} />
        )}
      </div>
    </Link>
  );
};

export default AuctionCard;

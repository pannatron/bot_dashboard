'use client';

import React from 'react';
import { Auction } from '@/app/types/auction';

interface CompletedAuctionCardProps {
  auction: Auction;
}

const CompletedAuctionCard: React.FC<CompletedAuctionCardProps> = ({ auction }) => {
  // Determine if the seller has elite status
  const isEliteSeller = auction.seller.subscriptionPlan === 'elite';
  
  return (
    <div className={`opacity-70 rounded-xl overflow-hidden shadow-lg cursor-not-allowed
      ${isEliteSeller 
        ? 'bg-gradient-to-b from-purple-800/30 to-purple-900/30 border-2 border-purple-500/30 elite-border-glow' 
        : 'bg-gradient-to-b from-gray-700/30 to-gray-800/30 border border-gray-700/50'
      }`}>
      {/* Non-clickable completed auction */}
      <div className={`relative h-48 flex items-center justify-center p-4 
        ${isEliteSeller ? 'bg-purple-900/10' : 'bg-black/30'}`}>
        {auction.bakugan?.imageUrl ? (
          <img
            src={auction.bakugan.imageUrl}
            alt={auction.bakugan.names[0]}
            className="h-full w-full object-contain grayscale"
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
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center elite-badge-shine">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="elite-text-glow">Elite</span>
            </span>
          )}
          <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
            Completed
          </span>
        </div>
        
        {/* Completed auction overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-gray-800/80 px-4 py-2 rounded-lg border border-gray-600 transform rotate-[-15deg] shadow-lg">
            <span className="text-xl font-bold text-gray-300">AUCTION ENDED</span>
          </div>
        </div>
      </div>
      <div className="p-4">
        <h2 className="text-lg font-semibold mb-1 text-white">
          {auction.bakugan?.names[0] || 'Bakugan'}
        </h2>
        <p className="text-sm text-gray-400 mb-3">
          {auction.bakugan?.element} | {auction.bakugan?.size}
        </p>
        <div className={`flex justify-between items-center mb-3 p-2 rounded-lg border
          ${isEliteSeller 
            ? 'bg-purple-900/20 border-purple-700/30 elite-price-highlight' 
            : 'bg-blue-900/20 border-blue-800/30'
          }`}>
          <span className="text-sm text-gray-300">Final Bid:</span>
          <span className={`text-lg font-bold ${isEliteSeller ? 'text-purple-400' : 'text-blue-400'}`}>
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
          <span className="font-medium text-blue-400">
            {auction.bids.length}
          </span>
        </div>
        
        <div className={`p-2 rounded-lg border text-center ${
          isEliteSeller 
            ? 'bg-purple-900/20 border-purple-700/30' 
            : 'bg-gray-800/50 border-gray-700/50'
        }`}>
          <span className={`text-sm ${isEliteSeller ? 'text-purple-400' : 'text-gray-400'}`}>
            Completed
          </span>
        </div>
      </div>
    </div>
  );
};

export default CompletedAuctionCard;

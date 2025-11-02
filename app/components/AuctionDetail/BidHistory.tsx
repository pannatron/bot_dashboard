import React from 'react';
import { format } from 'date-fns';
import { Auction, Bid, AnimationState } from './types';

interface BidHistoryProps {
  auction: Auction;
  animationState: AnimationState;
}

const BidHistory: React.FC<BidHistoryProps> = ({ auction, animationState }) => {
  const bids = auction.bids || [];
  const { newBidReceived } = animationState;

  return (
    <div className={`bg-gradient-to-br from-gray-800/80 to-gray-900/80 rounded-xl border p-6 relative overflow-hidden shadow-xl
      ${auction.seller?.subscriptionPlan === 'elite' 
        ? 'border-purple-700/50 elite-border-glow' 
        : 'border-gray-700/50'
      }`}>
      {/* Bid history animation overlay */}
      {newBidReceived && (
        <div className={`absolute inset-0 rounded-lg ${
          auction.seller?.subscriptionPlan === 'elite' 
            ? 'bg-purple-500/5 animate-bid-pulse' 
            : 'bg-blue-500/5 animate-bid-pulse'
        }`}></div>
      )}
      <div className="flex justify-between items-center mb-4">
        <h3 className={`text-xl font-semibold ${
          auction.seller?.subscriptionPlan === 'elite' 
            ? 'text-purple-300 elite-text-glow' 
            : 'text-blue-300'
        }`}>Bid History</h3>
        <div className="flex items-center">
          <span className="text-sm text-gray-400 mr-2">Total Bids:</span>
          <span className={`text-lg font-bold ${
            auction.seller?.subscriptionPlan === 'elite' 
              ? 'text-purple-400' 
              : 'text-blue-400'
          }`}>{bids.length}</span>
        </div>
      </div>
      <div className={`border-b mb-4 ${
        auction.seller?.subscriptionPlan === 'elite' 
          ? 'border-purple-700/50' 
          : 'border-gray-700/50'
      }`}></div>
      {bids.length === 0 ? (
        <p className="text-gray-400 text-sm">No bids yet</p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {[...bids].reverse().map((bid, index) => (
            <div 
              key={index} 
              className={`flex justify-between items-center text-sm border-b border-gray-700 pb-2 
                ${index === 0 && newBidReceived ? 'bg-blue-500/20 animate-fadeIn rounded-md p-2 -mx-2 shadow-md' : ''}
              `}
            >
              <div>
                <span className={`font-medium ${index === 0 && newBidReceived ? 'text-yellow-300' : 'text-white'}`}>
                  {bid.user?.username || bid.user?.name || 'Anonymous'}
                </span>
                <span className="text-xs text-gray-400 block">
                  {format(new Date(bid.timestamp), 'PPp')}
                </span>
              </div>
              <div className={`font-medium ${index === 0 && newBidReceived ? 'text-yellow-300' : 'text-blue-300'}`}>
                THB {bid.amount?.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BidHistory;

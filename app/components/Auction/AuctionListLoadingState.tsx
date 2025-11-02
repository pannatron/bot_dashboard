'use client';

import React from 'react';

const AuctionListLoadingState: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(6)].map((_, index) => (
        <div 
          key={index} 
          className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl overflow-hidden border border-gray-700/50 shadow-lg animate-pulse"
        >
          {/* Image placeholder */}
          <div className="h-48 bg-gradient-to-br from-gray-700/30 to-gray-800/50 relative">
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
            <div className="absolute top-3 left-3">
              <div className="h-6 w-16 bg-gray-600/50 rounded-full"></div>
            </div>
            <div className="absolute top-3 right-3">
              <div className="h-6 w-20 bg-gray-600/50 rounded-full"></div>
            </div>
          </div>
          
          {/* Content placeholder */}
          <div className="p-4 space-y-3">
            {/* Title */}
            <div className="space-y-2">
              <div className="h-5 bg-gray-700/50 rounded-lg w-3/4"></div>
              <div className="h-4 bg-gray-700/30 rounded-lg w-1/2"></div>
            </div>
            
            {/* Price section */}
            <div className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 rounded-lg p-3 border border-blue-800/30">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <div className="h-3 bg-gray-600/40 rounded w-16"></div>
                  <div className="h-6 bg-blue-400/30 rounded w-20"></div>
                </div>
                <div className="space-y-1">
                  <div className="h-3 bg-gray-600/40 rounded w-12"></div>
                  <div className="h-4 bg-gray-600/40 rounded w-16"></div>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="flex justify-between items-center pt-2">
              <div className="h-4 bg-gray-700/40 rounded w-20"></div>
              <div className="h-4 bg-gray-700/40 rounded w-24"></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AuctionListLoadingState;

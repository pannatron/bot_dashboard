import React from 'react';
import { Auction } from './types';

interface BakuganInfoProps {
  auction: Auction;
}

const BakuganInfo: React.FC<BakuganInfoProps> = ({ auction }) => {
  const bakugan = auction.bakugan;

  return (
    <div className="md:col-span-2 bg-gradient-to-br from-gray-800/80 to-gray-900/80 rounded-xl border border-gray-700/50 overflow-hidden shadow-xl">
      <div className="p-6">
        {bakugan?.imageUrl && (
          <div className="mb-6 flex justify-center">
            <div className="relative group">
              <div className="relative">
                <img
                  src={bakugan.imageUrl}
                  alt={bakugan.names?.[0] || 'Bakugan'}
                  className="max-h-72 object-contain rounded-lg p-4 shadow-2xl group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>
          </div>
        )}
        <div className="mb-6">
          <h2 className="text-2xl font-semibold mb-4 text-blue-300 border-b border-gray-700/50 pb-2">
            {bakugan?.names?.[0] || 'Bakugan'}
          </h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-800/80 shadow-inner">
              <span className="font-medium text-blue-300 block mb-1">Element</span> 
              <span className="text-white">{bakugan?.element}</span>
            </div>
            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-800/80 shadow-inner">
              <span className="font-medium text-blue-300 block mb-1">Size</span> 
              <span className="text-white">{bakugan?.size}</span>
            </div>
            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-800/80 shadow-inner">
              <span className="font-medium text-blue-300 block mb-1">Properties</span> 
              <span className="text-white">{bakugan?.specialProperties || 'Normal'}</span>
            </div>
            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-800/80 shadow-inner">
              <span className="font-medium text-blue-300 block mb-1">Series</span> 
              <span className="text-white">{bakugan?.series || 'N/A'}</span>
            </div>
            <div className="col-span-2 bg-blue-900/30 p-4 rounded-lg border border-blue-800/50 shadow-inner">
              <span className="font-medium text-blue-300 block mb-1">Market Price (Latest)</span> 
              <span className="text-white text-lg font-bold">THB {bakugan?.currentPrice?.toFixed(2) || 'N/A'}</span>
              <div className="text-xs text-blue-200 mt-1 opacity-75">
                Based on latest price history
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BakuganInfo;

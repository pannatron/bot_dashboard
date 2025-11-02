'use client';

import React from 'react';

interface AuctionStatusFilterProps {
  statusFilter: string;
  setStatusFilter: (status: string) => void;
}

const AuctionStatusFilter: React.FC<AuctionStatusFilterProps> = ({ 
  statusFilter, 
  setStatusFilter 
}) => {
  return (
    <div className="flex rounded-md overflow-hidden border border-blue-500/30 mb-6">
      <button
        onClick={() => setStatusFilter('active')}
        className={`flex-1 px-3 py-1.5 text-xs font-medium ${
          statusFilter === 'active'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
        } transition-colors`}
      >
        Active
      </button>
      <button
        onClick={() => setStatusFilter('completed')}
        className={`flex-1 px-3 py-1.5 text-xs font-medium ${
          statusFilter === 'completed'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
        } transition-colors`}
      >
        Completed
      </button>
    </div>
  );
};

export default AuctionStatusFilter;

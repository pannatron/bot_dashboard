'use client';

import React from 'react';

interface CompactAuctionPaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  onPageChange: (page: number) => void;
  loading?: boolean;
  itemsPerPage?: number;
  onItemsPerPageChange?: (limit: number) => void;
}

const CompactAuctionPagination: React.FC<CompactAuctionPaginationProps> = ({
  currentPage,
  totalPages,
  totalCount,
  hasNextPage,
  hasPrevPage,
  onPageChange,
  loading = false,
  itemsPerPage = 6,
  onItemsPerPageChange
}) => {
  if (totalCount === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-between w-full mb-6">
      {/* Page size selector and results count */}
      <div className="flex items-center space-x-3">
        {onItemsPerPageChange && (
          <div className="flex items-center space-x-2">
            <span className="text-xs text-gray-400">Show:</span>
            <select 
              value={itemsPerPage}
              onChange={(e) => onItemsPerPageChange(parseInt(e.target.value))}
              className="bg-gray-800/70 border border-gray-700 rounded-md text-xs text-gray-300 px-2 py-1"
            >
              <option value="6">6</option>
              <option value="12">12</option>
              <option value="24">24</option>
              <option value="48">48</option>
            </select>
          </div>
        )}
        
        {/* Results count */}
        <div className="text-xs text-gray-400">
          <span className="font-medium text-blue-400">{totalCount}</span> items
        </div>
      </div>
      
      {/* Compact pagination controls - only show if more than 1 page */}
      {totalPages > 1 && (
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-lg p-1 border border-gray-800/50 flex items-center">
          {/* Previous Page Button */}
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!hasPrevPage || loading}
            className={`p-1 rounded ${
              !hasPrevPage || loading
                ? 'text-gray-600 cursor-not-allowed'
                : 'text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          {/* Current page info */}
          <div className="px-3 py-1 text-sm text-gray-300">
            <span className="font-semibold text-blue-400">{currentPage}</span>
            <span className="text-gray-500"> / </span>
            <span className="font-semibold">{totalPages}</span>
          </div>
          
          {/* Next Page Button */}
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!hasNextPage || loading}
            className={`p-1 rounded ${
              !hasNextPage || loading
                ? 'text-gray-600 cursor-not-allowed'
                : 'text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default CompactAuctionPagination;

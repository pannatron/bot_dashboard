'use client';

import React from 'react';

interface AuctionPaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  onPageChange: (page: number) => void;
  loading?: boolean;
  position?: 'top' | 'bottom';
  itemsPerPage?: number;
  onItemsPerPageChange?: (limit: number) => void;
}

const AuctionPagination: React.FC<AuctionPaginationProps> = ({
  currentPage,
  totalPages,
  totalCount,
  hasNextPage,
  hasPrevPage,
  onPageChange,
  loading = false,
  position = 'bottom',
  itemsPerPage = 6,
  onItemsPerPageChange
}) => {
  // แสดง pagination เสมอเมื่อมีข้อมูล แม้จะมีแค่ 1 หน้า เพื่อให้ผู้ใช้เห็นข้อมูลสถิติ
  if (totalCount === 0) return null;

  const marginClass = position === 'top' ? 'mt-6 mb-6' : 'mt-12';

  return (
    <div className={`${marginClass} flex flex-col items-center space-y-4`}>
      {/* Results count and page size selector */}
      <div className="flex items-center justify-between w-full max-w-md">
        <div className="text-sm text-gray-400">
          Showing {((currentPage - 1) * (itemsPerPage || 6)) + 1}-{Math.min(currentPage * (itemsPerPage || 6), totalCount)} of <span className="font-medium text-blue-400">{totalCount}</span> items
        </div>
        
        {onItemsPerPageChange && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-400">Items per page:</span>
            <select 
              value={itemsPerPage}
              onChange={(e) => onItemsPerPageChange(parseInt(e.target.value))}
              className="bg-gray-800/70 border border-gray-700 rounded-lg text-sm text-gray-300 px-2 py-1"
            >
              <option value="6">6</option>
              <option value="12">12</option>
              <option value="24">24</option>
              <option value="48">48</option>
            </select>
          </div>
        )}
      </div>
      
      {/* Pagination controls - only show if more than 1 page */}
      {totalPages > 1 && (
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-xl p-2 border border-gray-800/50 inline-flex items-center">
          {/* Previous Page Button */}
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!hasPrevPage || loading}
            className={`px-3 py-2 rounded-lg mr-2 ${
              !hasPrevPage || loading
                ? 'bg-gray-800/30 text-gray-600 cursor-not-allowed'
                : 'bg-gray-800/70 text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          {/* Page Numbers */}
          <div className="flex space-x-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              // Calculate which page numbers to show
              let pageNum;
              if (totalPages <= 5) {
                // If 5 or fewer pages, show all
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                // If current page is near the start
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                // If current page is near the end
                pageNum = totalPages - 4 + i;
              } else {
                // If current page is in the middle
                pageNum = currentPage - 2 + i;
              }
              
              return (
                <button
                  key={i}
                  onClick={() => onPageChange(pageNum)}
                  disabled={loading}
                  className={`w-10 h-10 rounded-lg ${
                    pageNum === currentPage
                      ? 'bg-blue-600 text-white font-semibold'
                      : loading
                      ? 'bg-gray-800/30 text-gray-600 cursor-not-allowed'
                      : 'bg-gray-800/70 text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>
          
          {/* Next Page Button */}
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!hasNextPage || loading}
            className={`px-3 py-2 rounded-lg ml-2 ${
              !hasNextPage || loading
                ? 'bg-gray-800/30 text-gray-600 cursor-not-allowed'
                : 'bg-gray-800/70 text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default AuctionPagination;

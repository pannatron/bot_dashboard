'use client';

import { PaginationInfo } from '../types/bakugan';

interface CompactPaginationProps {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export default function CompactPagination({
  pagination,
  onPageChange,
  onLimitChange
}: CompactPaginationProps) {
  if (pagination.total === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3">
      {/* Page size selector */}
      <div className="flex items-center space-x-1 sm:space-x-2">
        <span className="text-xs text-gray-400 hidden sm:inline">Show:</span>
        <select 
          value={pagination.limit}
          onChange={(e) => onLimitChange(parseInt(e.target.value))}
          className="bg-gray-800/70 border border-gray-700 rounded-md text-xs text-gray-300 px-2 py-1 min-w-[50px] sm:min-w-[60px]"
        >
          <option value="6">6</option>
          <option value="12">12</option>
          <option value="24">24</option>
          <option value="48">48</option>
        </select>
      </div>
      
      {/* Compact pagination controls */}
      <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-lg p-1 border border-gray-800/50 flex items-center">
        {/* Previous Page Button */}
        <button
          onClick={() => {
            if (pagination.page > 1) {
              onPageChange(pagination.page - 1);
            }
          }}
          disabled={pagination.page <= 1}
          className={`p-1 rounded ${
            pagination.page <= 1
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
          <span className="font-semibold text-blue-400">{pagination.page}</span>
          <span className="text-gray-500"> / </span>
          <span className="font-semibold">{pagination.pages}</span>
        </div>
        
        {/* Next Page Button */}
        <button
          onClick={() => {
            if (pagination.page < pagination.pages) {
              onPageChange(pagination.page + 1);
            }
          }}
          disabled={pagination.page >= pagination.pages}
          className={`p-1 rounded ${
            pagination.page >= pagination.pages
              ? 'text-gray-600 cursor-not-allowed'
              : 'text-gray-300 hover:bg-blue-600/30 hover:text-blue-300'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      
      {/* Results count */}
      <div className="text-xs text-gray-400 text-center">
        <span className="font-medium text-blue-400">{pagination.total}</span>
        <span className="hidden sm:inline"> items</span>
      </div>
    </div>
  );
}

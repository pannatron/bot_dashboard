'use client';

import { useState } from 'react';
import PortfolioCard from './BakuganCard/PortfolioCard';
import CompactPagination from './CompactPagination';
import { PaginationInfo } from '../types/bakugan';

interface PortfolioItem {
  portfolioId: string;
  addedAt: string;
  notes?: string;
  quantity: number;
  bakugan: any;
}

interface PortfolioListProps {
  portfolioItems: PortfolioItem[];
  pagination?: PaginationInfo;
  loading?: boolean;
  onRemoveFromPortfolio: (portfolioId: string) => Promise<void>;
  onUpdateQuantity: (portfolioId: string, quantity: number) => Promise<void>;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

const PortfolioList = ({
  portfolioItems,
  pagination,
  loading = false,
  onRemoveFromPortfolio,
  onUpdateQuantity,
  onPageChange,
  onLimitChange,
  onRefresh,
  refreshing = false,
}: PortfolioListProps) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpdateQuantity = async (portfolioId: string, quantity: number) => {
    setIsUpdating(true);
    setError(null);
    
    try {
      await onUpdateQuantity(portfolioId, quantity);
      
      // Log success for debugging
      console.log(`Successfully updated quantity for portfolio item ${portfolioId} to ${quantity}`);
    } catch (err: any) {
      console.error('Error updating quantity:', err);
      setError(err.message || 'Failed to update quantity');
    } finally {
      setIsUpdating(false);
    }
  };

  // Calculate total portfolio value
  const totalValue = portfolioItems.reduce((sum, item) => {
    return sum + (item.bakugan?.currentPrice || 0) * (item.quantity || 1);
  }, 0);

  return (
    <div>
      {/* Pagination Controls - Top */}
      {pagination && onPageChange && onLimitChange && (
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-400">
              Showing {portfolioItems.length} of {pagination.total} items
            </div>
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={refreshing || loading}
                className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-blue-300 border border-blue-500/30 hover:from-blue-500/30 hover:to-purple-500/30 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Refresh portfolio data"
              >
                {refreshing ? (
                  <>
                    <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Refreshing...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Refresh</span>
                  </>
                )}
              </button>
            )}
          </div>
          <CompactPagination
            pagination={pagination}
            onPageChange={onPageChange}
            onLimitChange={onLimitChange}
          />
        </div>
      )}
      
      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-300">
          <p>{error}</p>
        </div>
      )}
      
      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {[...Array(pagination?.limit || 6)].map((_, index) => (
            <div key={`skeleton-${index}`} className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-4 border border-gray-800/50 animate-pulse">
              <div className="w-full h-48 bg-gray-800/70 rounded-xl mb-4"></div>
              <div className="h-6 bg-gray-800/70 rounded-lg w-3/4 mb-2"></div>
              <div className="h-4 bg-gray-800/70 rounded-lg w-1/2 mb-4"></div>
              <div className="flex justify-between items-center">
                <div className="h-8 bg-gray-800/70 rounded-lg w-16"></div>
                <div className="h-8 bg-gray-800/70 rounded-lg w-20"></div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* Portfolio Items Grid */}
      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {portfolioItems.map((item) => (
            <div key={item.portfolioId} className="relative">
              <PortfolioCard
                id={item.bakugan._id}
                names={item.bakugan.names}
                element={item.bakugan.element}
                imageUrl={item.bakugan.imageUrl}
                currentPrice={item.bakugan.currentPrice}
                portfolioId={item.portfolioId}
                quantity={item.quantity}
                onRemoveFromPortfolio={onRemoveFromPortfolio}
                onUpdateQuantity={handleUpdateQuantity}
              />
            </div>
          ))}
        </div>
      )}
      
      {/* Empty State */}
      {!loading && portfolioItems.length === 0 && (
        <div className="text-center py-12 bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50 mb-6">
          <p className="text-gray-400 text-lg mb-4">Your portfolio is empty.</p>
          <a 
            href="/bakumania"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300"
          >
            Browse Bakugan to Add
          </a>
        </div>
      )}
      
      {/* Pagination Controls - Bottom */}
      {pagination && onPageChange && onLimitChange && pagination.pages > 1 && (
        <div className="flex justify-center">
          <CompactPagination
            pagination={pagination}
            onPageChange={onPageChange}
            onLimitChange={onLimitChange}
          />
        </div>
      )}
    </div>
  );
};

export default PortfolioList;

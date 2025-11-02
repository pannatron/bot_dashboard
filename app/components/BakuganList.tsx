'use client';

import { Bakugan, PricePoint, elements } from '../types/bakugan';
import BakuganCard from './BakuganCard';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

interface BakuganListProps {
  filteredItems: Bakugan[];
  loading: boolean;
  isTransitioning: boolean;
  error: string | null;
  priceHistories: Record<string, PricePoint[]>;
  pagination: {
    limit: number;
  };
  isAdmin: boolean;
  favoriteItems?: { id: string; bakuganId: string }[]; // Array of favorite items with IDs
  portfolioItems?: { id: string; bakuganId: string; quantity?: number }[]; // Array of portfolio items with IDs and quantities
  activeTab?: 'portfolio' | 'favorites' | 'main';
  regularItemsLoading?: boolean; // New prop to indicate if regular items are loading after Bakutech
  onUpdatePrice: (
    bakuganId: string,
    price: number,
    notes: string,
    referenceUri: string,
    date: string
  ) => void;
  onUpdateDetails?: (
    bakuganId: string,
    names: string[],
    size: string,
    element: string,
    specialProperties: string,
    series: string,
    imageUrl: string,
    referenceUri: string,
    difficultyOfObtaining: number
  ) => Promise<boolean>;
  onDeleteBakugan?: (bakuganId: string) => void;
  onAddToFavorite?: (bakuganId: string) => void;
  onRemoveFromFavorite?: (favoriteId: string) => void;
  onAddToPortfolio?: (bakuganId: string, quantity?: number) => void;
  onRemoveFromPortfolio?: (portfolioId: string) => void;
  onUpdatePortfolioQuantity?: (portfolioId: string, quantity: number) => void;
}

export default function BakuganList({
  filteredItems,
  loading,
  isTransitioning,
  error,
  priceHistories,
  pagination,
  isAdmin,
  favoriteItems = [],
  portfolioItems = [],
  activeTab = 'main',
  regularItemsLoading = false,
  onUpdatePrice,
  onUpdateDetails,
  onDeleteBakugan,
  onAddToFavorite,
  onRemoveFromFavorite,
  onAddToPortfolio,
  onRemoveFromPortfolio,
  onUpdatePortfolioQuantity
}: BakuganListProps) {
  const { data: session } = useSession();
  return (
    <div className="relative">

      {/* Error Message */}
      {error && (
        <div className="mb-8 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-300">
          <p className="font-semibold">Error: {error}</p>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      )}

      {/* Content based on toggle with smooth transition */}
      <div className="relative">
        {/* Content container with dynamic height to prevent layout shifts */}
        <div className="relative min-h-[500px]">
          {/* Loading Skeleton */}
          {(loading || isTransitioning) && (
            <div className="space-y-6 absolute inset-0 w-full z-10">
              {[...Array(pagination.limit || 6)].map((_, index) => (
                <div key={`skeleton-${index}`} className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-4 sm:p-6 border border-gray-800/50 animate-pulse">
                  <div className="flex flex-col lg:flex-row gap-4 sm:gap-6">
                    {/* Image and Info Skeleton */}
                    <div className="lg:w-1/3">
                      <div className="relative w-full h-40 sm:h-48 lg:h-64 mb-4 overflow-hidden rounded-xl bg-gray-800/70"></div>
                      <div className="h-5 sm:h-6 bg-gray-800/70 rounded-lg w-3/4 mb-3 sm:mb-4"></div>
                      <div className="grid grid-cols-2 gap-2 mb-3 sm:mb-4">
                        <div className="p-2 rounded-lg bg-gray-800/70 h-12 sm:h-16"></div>
                        <div className="p-2 rounded-lg bg-gray-800/70 h-12 sm:h-16"></div>
                      </div>
                      <div className="p-3 rounded-xl bg-gray-800/70 h-16 sm:h-20 mb-4"></div>
                    </div>
                    
                    {/* Chart Skeleton */}
                    <div className="lg:w-2/3">
                      <div className="bg-gray-800/30 rounded-xl p-3 sm:p-4 border border-gray-700/50 mb-4 sm:mb-6">
                        <div className="flex justify-between items-center mb-3 sm:mb-4">
                          <div className="h-5 sm:h-6 bg-gray-800/70 rounded-lg w-1/4"></div>
                          <div className="h-5 sm:h-6 bg-gray-800/70 rounded-lg w-1/5"></div>
                        </div>
                        <div className="h-48 sm:h-64 lg:h-72 bg-gray-800/50 rounded-lg"></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Regular Bakugan Cards */}
          <div 
            className={`space-y-6 transition-opacity duration-300 ${
              loading || isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {/* Loading indicator for regular items (appears at the bottom when Bakutech items are already loaded) */}
            {regularItemsLoading && (
              <div className="flex justify-center items-center py-6 mt-8 bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-4 border border-gray-800/50">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mr-3"></div>
                <p className="text-blue-300">Loading more items...</p>
              </div>
            )}
            {filteredItems.length === 0 && !loading ? (
              <div className="text-center py-12">
                <p className="text-gray-400 text-lg">
                  No Bakugan items found. Please check back later!
                </p>
              </div>
            ) : (
              filteredItems.map((bakugan) => (
                <div key={bakugan._id} className="relative">
                  {/* Element Icon Overlay */}
                  <div className="absolute -top-3 -right-3 z-10">
                    <div className="w-12 h-12 rounded-full bg-gray-800/80 p-1 border border-gray-700/50 flex items-center justify-center">
                      {elements.find(e => e.value === bakugan.element) && (
                        <img 
                          src={elements.find(e => e.value === bakugan.element)?.image} 
                          alt={bakugan.element}
                          className="w-8 h-8 object-contain"
                        />
                      )}
                    </div>
                  </div>
                  
                  <BakuganCard
                    id={bakugan._id}
                    names={bakugan.names}
                    size={bakugan.size}
                    element={bakugan.element}
                    specialProperties={bakugan.specialProperties}
                    series={bakugan.series}
                    imageUrl={bakugan.imageUrl}
                    currentPrice={bakugan.currentPrice}
                    referenceUri={bakugan.referenceUri}
                    priceHistory={priceHistories[bakugan._id] || []}
                    isInFavorites={favoriteItems.some(item => item.bakuganId === bakugan._id)}
                    isInPortfolio={portfolioItems.some(item => item.bakuganId === bakugan._id)}
                    favoriteId={favoriteItems.find(item => item.bakuganId === bakugan._id)?.id}
                    portfolioId={portfolioItems.find(item => item.bakuganId === bakugan._id)?.id}
                    quantity={portfolioItems.find(item => item.bakuganId === bakugan._id)?.quantity}
                    activeTab={activeTab}
                    onUpdatePrice={onUpdatePrice}
                    onUpdateDetails={isAdmin ? onUpdateDetails : undefined}
                    onDeleteBakugan={isAdmin ? onDeleteBakugan : undefined}
                    onAddToFavorite={onAddToFavorite}
                    onRemoveFromFavorite={onRemoveFromFavorite}
                    onAddToPortfolio={onAddToPortfolio}
                    onRemoveFromPortfolio={onRemoveFromPortfolio}
                    onUpdatePortfolioQuantity={onUpdatePortfolioQuantity}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

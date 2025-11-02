'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import BakuganList from '../components/BakuganList';
import PortfolioList from '../components/PortfolioList';
import PortfolioAnalytics from '../components/PortfolioAnalytics';
import CompactPagination from '../components/CompactPagination';
import Link from 'next/link';
import { usePaginatedData } from '../hooks/usePaginatedData';
import { useUserData } from '../hooks/useUserData';
import { hasFeatureAccess } from '../utils/subscription';

interface PortfolioItem {
  portfolioId: string;
  addedAt: string;
  notes?: string;
  quantity: number;
  bakugan: any;
}

interface FavoriteItem {
  favoriteId: string;
  addedAt: string;
  notes?: string;
  bakugan: any;
}

export default function PortfolioPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'portfolio' | 'favorites'>('portfolio');
  
  // State for portfolio summary data (all items for calculations)
  const [portfolioSummary, setPortfolioSummary] = useState<{
    summary: {
      totalItems: number;
      totalQuantity: number;
      totalValue: number;
      averageValue: number;
    };
    items: PortfolioItem[];
  } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  
  // Use paginated data for portfolio
  const {
    data: portfolioItems,
    pagination: portfolioPagination,
    loading: portfolioLoading,
    error: portfolioError,
    handlePageChange: handlePortfolioPageChange,
    handleLimitChange: handlePortfolioLimitChange,
    refreshData: refreshPortfolioData,
    removeItem: removePortfolioItem,
    updateItem: updatePortfolioItem
  } = usePaginatedData<PortfolioItem>({
    apiEndpoint: '/api/portfolio',
    initialLimit: 6
  });

  // Use paginated data for favorites
  const {
    data: favoriteItems,
    pagination: favoritesPagination,
    loading: favoritesLoading,
    error: favoritesError,
    handlePageChange: handleFavoritesPageChange,
    handleLimitChange: handleFavoritesLimitChange,
    refreshData: refreshFavoritesData,
    removeItem: removeFavoriteItem
  } = usePaginatedData<FavoriteItem>({
    apiEndpoint: '/api/favorites',
    initialLimit: 6
  });

  // Get price histories from useUserData
  const {
    priceHistories,
    loading: userDataLoading,
    addPortfolioItem,
    removePortfolioItem: removePortfolioItemFromUserData,
    portfolioItems: allPortfolioItems,
    refreshData: refreshUserData,
  } = useUserData();

  // Function to fetch portfolio summary data
  const fetchPortfolioSummary = async () => {
    if (status !== 'authenticated') return;
    
    setSummaryLoading(true);
    setSummaryError(null);
    
    try {
      const response = await fetch('/api/portfolio/summary');
      if (response.ok) {
        const data = await response.json();
        setPortfolioSummary(data);
      } else {
        throw new Error('Failed to fetch portfolio summary');
      }
    } catch (error) {
      console.error('Error fetching portfolio summary:', error);
      setSummaryError('Failed to load portfolio summary');
    } finally {
      setSummaryLoading(false);
    }
  };

  // Set active tab based on URL parameter
  useEffect(() => {
    const tabParam = searchParams?.get('tab');
    if (tabParam === 'favorites') {
      setActiveTab('favorites');
    } else {
      setActiveTab('portfolio');
    }
  }, [searchParams]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=/portfolio');
    }
  }, [status, router]);

  // Check if user has access to portfolio feature
  const hasPortfolioAccess = session?.user && hasFeatureAccess(session.user.subscriptionPlan, 'portfolio');
  const hasFavoritesAccess = session?.user && hasFeatureAccess(session.user.subscriptionPlan, 'favorites');

  // If user doesn't have access to portfolio, show upgrade message
  if (status === 'authenticated' && !hasPortfolioAccess) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
        <div className="text-center py-12 bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-8 border border-gray-700/30 shadow-lg">
          <div className="flex justify-center mb-6">
            <svg className="w-20 h-20 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-4">Portfolio Feature Locked</h1>
          <p className="text-gray-300 text-lg mb-8">
            Upgrade to Pro or Elite to access the Portfolio feature and manage your Bakugan collection.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link 
              href="/pricing"
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 text-white font-semibold hover:from-yellow-400 hover:to-orange-400 transition-all duration-300 shadow-lg hover:shadow-yellow-500/20"
            >
              Upgrade to Pro
            </Link>
            <Link 
              href="/bakumania"
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-400 hover:to-purple-400 transition-all duration-300 shadow-lg hover:shadow-blue-500/20"
            >
              Browse Bakugan
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Fetch portfolio summary when authenticated and on portfolio tab
  useEffect(() => {
    if (status === 'authenticated' && activeTab === 'portfolio') {
      fetchPortfolioSummary();
    }
  }, [status, activeTab]);

  // Handle removing a bakugan from portfolio
  const handleRemoveFromPortfolio = async (portfolioId: string) => {
    try {
      const response = await fetch(`/api/portfolio/${portfolioId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Remove the item from the local state (paginated data)
        removePortfolioItem((item: PortfolioItem) => item.portfolioId === portfolioId);
        
        // Remove the item from useUserData state for immediate UI update
        removePortfolioItemFromUserData(portfolioId);
        
        // Only refresh summary data in background without affecting UI
        fetchPortfolioSummary();
      }
    } catch (error) {
      console.error('Error removing from portfolio:', error);
    }
  };
  
  // Handle updating portfolio item quantity
  const handleUpdateQuantity = async (portfolioId: string, quantity: number) => {
    try {
      console.log(`Updating portfolio item ${portfolioId} quantity to ${quantity}`);
      
      // Ensure quantity is a number
      const numericQuantity = Number(quantity);
      
      // Send the API request to update the database
      const response = await fetch(`/api/portfolio/${portfolioId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quantity: numericQuantity }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Update quantity response:', result);
        
        // Update the local state
        updatePortfolioItem(
          (item: PortfolioItem) => item.portfolioId === portfolioId,
          (item: PortfolioItem) => ({ ...item, quantity: numericQuantity })
        );
        // Refresh summary data
        fetchPortfolioSummary();
      } else {
        console.error('Failed to update quantity:', await response.text());
        throw new Error('Failed to update quantity');
      }
    } catch (error) {
      console.error('Error updating portfolio quantity:', error);
      throw error;
    }
  };
  
  // Handle removing a bakugan from favorites
  const handleRemoveFromFavorite = async (favoriteId: string) => {
    try {
      const response = await fetch(`/api/favorites/${favoriteId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Remove the item from the local state
        removeFavoriteItem((item: FavoriteItem) => item.favoriteId === favoriteId);
      }
    } catch (error) {
      console.error('Error removing from favorites:', error);
    }
  };

  // Handle adding a bakugan to portfolio
  const handleAddToPortfolio = async (bakuganId: string, quantity: number = 1) => {
    try {
      const response = await fetch('/api/portfolio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ bakuganId, quantity }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Add the bakugan to the local portfolio items state
        const bakugan = favoriteItems.find(item => item.bakugan._id === bakuganId)?.bakugan;
        if (bakugan) {
          addPortfolioItem({
            portfolioId: data.portfolioItem.id,
            addedAt: data.portfolioItem.addedAt,
            notes: data.portfolioItem.notes,
            quantity: data.portfolioItem.quantity,
            bakugan
          });
        }
        
        // Only refresh summary data in background without affecting UI
        fetchPortfolioSummary();
      }
    } catch (error) {
      console.error('Error adding to portfolio:', error);
    }
  };

  // Enhanced refresh function that also refreshes summary
  const handleRefreshPortfolio = () => {
    refreshPortfolioData();
    fetchPortfolioSummary();
  };

  // Format bakugan items for BakuganList component based on active tab
  const formattedBakuganItems = activeTab === 'portfolio' 
    ? portfolioItems
        .filter(item => item.bakugan)
        .map(item => ({
          ...item.bakugan,
          portfolioId: item.portfolioId,
          quantity: item.quantity
        }))
    : favoriteItems
        .filter(item => item.bakugan)
        .map(item => ({
          ...item.bakugan,
          favoriteId: item.favoriteId
        }));

  // Format portfolio and favorite items for BakuganList component
  // Use allPortfolioItems from useUserData to have complete portfolio data for isInPortfolio check
  const formattedPortfolioItems = allPortfolioItems
    .filter(item => item.bakugan)
    .map(item => ({
      id: item.portfolioId,
      bakuganId: item.bakugan._id,
      quantity: item.quantity
    }));

  const formattedFavoriteItems = favoriteItems
    .filter(item => item.bakugan)
    .map(item => ({
      id: item.favoriteId,
      bakuganId: item.bakugan._id
    }));

  const currentLoading = activeTab === 'portfolio' ? portfolioLoading : favoritesLoading;
  const currentError = activeTab === 'portfolio' ? portfolioError : favoritesError;
  const currentPagination = activeTab === 'portfolio' ? portfolioPagination : favoritesPagination;

  if (status === 'loading') {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
      {/* Header with Tabs */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-1.5 bg-gradient-to-b from-blue-400 to-purple-500 rounded-full"></div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">Your Bakugan Collection</h1>
        </div>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <p className="text-gray-300 ml-5">
            Manage your Bakugan collection and track prices over time.
          </p>
          <div className="flex gap-2">
            <button
              onClick={activeTab === 'portfolio' ? handleRefreshPortfolio : refreshFavoritesData}
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-green-500/20 to-teal-500/20 text-white border border-green-500/30 hover:from-green-500/30 hover:to-teal-500/30 transition-all duration-300 shadow-md hover:shadow-green-500/10 flex items-center gap-2"
              disabled={currentLoading || summaryLoading}
            >
              {(currentLoading || summaryLoading) ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Refreshing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </span>
              )}
            </button>
            <Link 
              href="/bakumania"
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-white border border-blue-500/30 hover:from-blue-500/30 hover:to-purple-500/30 transition-all duration-300 shadow-md hover:shadow-blue-500/10"
            >
              Browse More
            </Link>
          </div>
        </div>
        
        {/* Tab Navigation */}
        <div className="flex border-b border-gray-700/50 mb-8 ml-5">
          <button
            className={`py-3 px-8 font-medium relative ${
              activeTab === 'portfolio'
                ? 'text-white'
                : 'text-gray-400 hover:text-gray-300'
            }`}
            onClick={() => setActiveTab('portfolio')}
          >
            Portfolio
            {activeTab === 'portfolio' && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-blue-400 to-purple-500"></div>
            )}
          </button>
          <button
            className={`py-3 px-8 font-medium relative ${
              activeTab === 'favorites'
                ? 'text-white'
                : 'text-gray-400 hover:text-gray-300'
            }`}
            onClick={() => setActiveTab('favorites')}
          >
            Favorites
            {activeTab === 'favorites' && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-red-400 to-pink-500"></div>
            )}
          </button>
        </div>
      </div>
      
      {/* Portfolio Summary - Only show when portfolio tab is active */}
      {activeTab === 'portfolio' && (
        <>
          <div className="mb-8 overflow-hidden">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">Portfolio Summary</h2>
              <div className="flex items-center gap-2">
                <div className="h-1 w-16 bg-gradient-to-r from-blue-400 to-purple-500 rounded-full"></div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-5 border border-gray-700/30 shadow-lg transform transition-all duration-300 hover:scale-[1.02] hover:shadow-blue-500/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-8 w-1 bg-gradient-to-b from-blue-400 to-purple-500 rounded-full"></div>
                  <p className="text-gray-300 font-medium">Total Items</p>
                </div>
                <p className="text-3xl font-bold text-white ml-4">
                  {summaryLoading ? (
                    <span className="animate-pulse">...</span>
                  ) : (
                    portfolioSummary?.summary.totalItems || portfolioPagination.total
                  )}
                </p>
              </div>
              
              <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-5 border border-gray-700/30 shadow-lg transform transition-all duration-300 hover:scale-[1.02] hover:shadow-purple-500/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-8 w-1 bg-gradient-to-b from-purple-400 to-pink-500 rounded-full"></div>
                  <p className="text-gray-300 font-medium">Total Value</p>
                </div>
                <p className="text-3xl font-bold text-white ml-4">
                  {summaryLoading ? (
                    <span className="animate-pulse">...</span>
                  ) : (
                    `฿${(portfolioSummary?.summary.totalValue || 0).toLocaleString()}`
                  )}
                </p>
              </div>
              
              <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-5 border border-gray-700/30 shadow-lg transform transition-all duration-300 hover:scale-[1.02] hover:shadow-green-500/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-8 w-1 bg-gradient-to-b from-green-400 to-teal-500 rounded-full"></div>
                  <p className="text-gray-300 font-medium">Average Value</p>
                </div>
                <p className="text-3xl font-bold text-white ml-4">
                  {summaryLoading ? (
                    <span className="animate-pulse">...</span>
                  ) : (
                    `฿${(portfolioSummary?.summary.averageValue || 0).toLocaleString(undefined, {maximumFractionDigits: 0})}`
                  )}
                </p>
              </div>
            </div>
          </div>
          
          {/* Portfolio Analytics */}
          {portfolioSummary?.items && portfolioSummary.items.length > 0 && (
            <PortfolioAnalytics portfolioItems={portfolioSummary.items} />
          )}
        </>
      )}
      
      {/* Favorites Summary - Only show when favorites tab is active */}
      {activeTab === 'favorites' && (
        <div className="mb-8 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-red-400 to-pink-500 bg-clip-text text-transparent">Favorites Summary</h2>
            <div className="flex items-center gap-2">
              <div className="h-1 w-16 bg-gradient-to-r from-red-400 to-pink-500 rounded-full"></div>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-5 border border-gray-700/30 shadow-lg transform transition-all duration-300 hover:scale-[1.02] hover:shadow-red-500/10">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-8 w-1 bg-gradient-to-b from-red-400 to-pink-500 rounded-full"></div>
                <p className="text-gray-300 font-medium">Total Favorites</p>
              </div>
              <p className="text-3xl font-bold text-white ml-4">{favoritesPagination.total}</p>
            </div>
            
            <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-5 border border-gray-700/30 shadow-lg transform transition-all duration-300 hover:scale-[1.02] hover:shadow-pink-500/10">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-8 w-1 bg-gradient-to-b from-pink-400 to-purple-500 rounded-full"></div>
                <p className="text-gray-300 font-medium">Tracking</p>
              </div>
              <p className="text-3xl font-bold text-white ml-4">Price Changes & Availability</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Items List */}
      {activeTab === 'portfolio' ? (
        <PortfolioList 
          portfolioItems={portfolioItems}
          pagination={portfolioPagination}
          loading={portfolioLoading}
          onRemoveFromPortfolio={handleRemoveFromPortfolio}
          onUpdateQuantity={handleUpdateQuantity}
          onPageChange={handlePortfolioPageChange}
          onLimitChange={handlePortfolioLimitChange}
          onRefresh={handleRefreshPortfolio}
          refreshing={portfolioLoading || summaryLoading}
        />
      ) : !favoritesLoading && formattedBakuganItems.length === 0 ? (
        <div className="text-center py-12 bg-gradient-to-br from-gray-900/80 to-gray-800/60 backdrop-blur-xl rounded-2xl p-8 border border-gray-700/30 shadow-lg">
          <div className="flex justify-center mb-6">
            <div className="h-20 w-1 bg-gradient-to-b from-red-400 to-pink-500 rounded-full"></div>
          </div>
          <p className="text-white text-xl font-medium mb-6">
            You don't have any favorites yet.
          </p>
          <Link 
            href="/bakumania"
            className="px-8 py-3 rounded-xl bg-gradient-to-r from-red-500 to-pink-500 text-white font-semibold hover:from-red-400 hover:to-pink-400 transition-all duration-300 shadow-lg hover:shadow-pink-500/20"
          >
            Browse Bakugan to Add
          </Link>
        </div>
      ) : (
        <>
          {/* Pagination Controls - Top */}
          {favoritesPagination.total > 0 && (
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="text-sm text-gray-400">
                  Showing {favoriteItems.length} of {favoritesPagination.total} favorites
                </div>
                <button
                  onClick={refreshFavoritesData}
                  disabled={favoritesLoading}
                  className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-gradient-to-r from-red-500/20 to-pink-500/20 text-red-300 border border-red-500/30 hover:from-red-500/30 hover:to-pink-500/30 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Refresh favorites data"
                >
                  {favoritesLoading ? (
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
              </div>
              <CompactPagination
                pagination={favoritesPagination}
                onPageChange={handleFavoritesPageChange}
                onLimitChange={handleFavoritesLimitChange}
              />
            </div>
          )}

          <BakuganList
            filteredItems={formattedBakuganItems}
            loading={favoritesLoading}
            isTransitioning={false}
            error={favoritesError}
            priceHistories={priceHistories}
            pagination={favoritesPagination}
            isAdmin={false}
            favoriteItems={formattedFavoriteItems}
            portfolioItems={formattedPortfolioItems}
            onUpdatePrice={() => {}}
            onRemoveFromFavorite={handleRemoveFromFavorite}
            onAddToPortfolio={handleAddToPortfolio}
            onRemoveFromPortfolio={handleRemoveFromPortfolio}
            activeTab={activeTab}
          />

          {/* Pagination Controls - Bottom */}
          {favoritesPagination.total > 0 && favoritesPagination.pages > 1 && (
            <div className="flex justify-center mt-8">
              <CompactPagination
                pagination={favoritesPagination}
                onPageChange={handleFavoritesPageChange}
                onLimitChange={handleFavoritesLimitChange}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

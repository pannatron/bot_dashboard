'use client';

import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import AddBakuganForm from '@/app/components/AddBakuganForm';
import ManageRecommendations from '@/app/components/ManageRecommendations';
import ManageBakutechRecommendations from '@/app/components/ManageBakutechRecommendations';
import UserManagement from '@/app/components/UserManagement';
import Link from 'next/link';
import { useBakuganData } from '@/app/hooks/useBakuganData';
import AdminBakuganTable from '@/app/components/AdminBakuganTable';
import { Bakugan, PricePoint } from '@/app/types/bakugan';
import BakuganEditForm from '@/app/components/BakuganCard/BakuganEditForm';
import PriceHistoryManager from '@/app/components/PriceHistoryManager';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';

// Admin page component
function AdminContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'add' | 'edit' | 'recommendations' | 'bakutech' | 'users' | 'kyc' | 'topup' | 'post-auction' | 'settings'>('add');
  
  // Get Bakugan data for edit/delete tab
  const {
    filteredItems,
    loading,
    error: bakuganError,
    pagination,
    priceHistories,
    isTransitioning,
    handleUpdatePrice,
    handleUpdateDetails,
    handleDeleteBakugan,
    handleDeletePriceHistory,
    updatePagination,
    updateFilter,
    nameSuggestions,
    showSuggestions,
    setShowSuggestions,
    filters,
    fetchBakuganItems,
  } = useBakuganData({ initialLimit: 20 });

  // State for modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [bakuganToEdit, setBakuganToEdit] = useState<Bakugan | null>(null);
  const [selectedPriceHistory, setSelectedPriceHistory] = useState<PricePoint[]>([]);

  // State for recent activity
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityStats, setActivityStats] = useState({
    activeDisputes: 0,
    pendingPayments: 0,
    completedToday: 0
  });

  // Fetch recent activity data
  const fetchRecentActivity = async () => {
    try {
      setActivityLoading(true);
      const response = await fetch('/api/admin/post-auction?limit=5');
      const data = await response.json();

      if (response.ok) {
        setRecentActivity(data.postAuctions || []);
        
        // Calculate stats
        const statsResponse = await fetch('/api/admin/post-auction?status=disputed');
        const disputedData = await statsResponse.json();
        
        const pendingResponse = await fetch('/api/admin/post-auction?status=payment_pending');
        const pendingData = await pendingResponse.json();
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const completedResponse = await fetch('/api/admin/post-auction?status=completed');
        const completedData = await completedResponse.json();
        
        const completedToday = completedData.postAuctions?.filter((item: any) => {
          if (!item.completedAt) return false;
          const itemDate = new Date(item.completedAt);
          itemDate.setHours(0, 0, 0, 0);
          return itemDate.getTime() === today.getTime();
        }).length || 0;

        console.log('Stats Debug:', {
          disputedTotal: disputedData.pagination?.total,
          disputedCount: disputedData.postAuctions?.length,
          pendingTotal: pendingData.pagination?.total,
          completedTotal: completedData.pagination?.total,
          completedToday
        });

        setActivityStats({
          activeDisputes: disputedData.pagination?.total || 0,
          pendingPayments: pendingData.pagination?.total || 0,
          completedToday
        });
      }
    } catch (error) {
      console.error('Error fetching recent activity:', error);
    } finally {
      setActivityLoading(false);
    }
  };

  // Handle clicking on recent activity item
  const handleActivityClick = (postAuctionId: string) => {
    router.push(`/admin/post-auction/${postAuctionId}`);
  };

  // Check authentication and admin status
  useEffect(() => {
    if (status === 'loading') return; // Still loading

    if (!session) {
      router.push('/auth/signin');
      return;
    }

    // Check if user is admin
    if (!session.user?.isAdmin) {
      router.push('/');
      return;
    }
  }, [session, status, router]);

  // Fetch recent activity when switching to post-auction tab
  useEffect(() => {
    if (activeTab === 'post-auction' && session?.user?.isAdmin) {
      fetchRecentActivity();
    }
  }, [activeTab, session]);

  // Handle edit button click
  const handleEditBakugan = (bakuganId: string) => {
    // Find the Bakugan to edit
    const bakugan = filteredItems.find(item => item._id === bakuganId);
    if (bakugan) {
      // Set the bakugan to edit and show the modal
      setBakuganToEdit(bakugan);
      setShowEditModal(true);
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    setShowEditModal(false);
    setBakuganToEdit(null);
    
    // Refresh data after editing with a longer delay to ensure UI updates
    setTimeout(async () => {
      await fetchBakuganItems();
    }, 500);
  };

  // Handle cancel price history
  const handleCancelPriceHistory = () => {
    setShowPriceModal(false);
    setBakuganToEdit(null);
    setSelectedPriceHistory([]);
    
    // Refresh data after updating price history with a longer delay to ensure UI updates
    setTimeout(async () => {
      await fetchBakuganItems();
    }, 500);
  };

  // Handle update price button click
  const handleUpdateBakuganPrice = (bakuganId: string) => {
    // Find the Bakugan to update price
    const bakugan = filteredItems.find(item => item._id === bakuganId);
    if (bakugan) {
      // Set the bakugan and show the price history modal
      setBakuganToEdit(bakugan);
      setSelectedPriceHistory(priceHistories[bakuganId] || []);
      setShowPriceModal(true);
    }
  };

  // Wrapper for handleDeletePriceHistory to update the selected price history
  const handleDeletePriceHistoryWrapper = async (priceHistoryId: string, bakuganId: string) => {
    const success = await handleDeletePriceHistory(priceHistoryId, bakuganId);
    if (success && bakuganToEdit && bakuganToEdit._id === bakuganId) {
      // Update the selected price history with the updated price history after a delay
      // to ensure the server has time to process the update
      setTimeout(() => {
        setSelectedPriceHistory(priceHistories[bakuganId] || []);
      }, 300);
    }
    return success;
  };
  
  // Wrapper for handleDeleteBakugan to refresh data after deletion
  const handleDeleteBakuganWrapper = async (bakuganId: string) => {
    const success = await handleDeleteBakugan(bakuganId);
    if (success) {
      // Refresh data after deletion with a longer delay to ensure UI updates
      setTimeout(async () => {
        await fetchBakuganItems();
      }, 500);
    }
    return success;
  };

  // Wrapper for handleUpdatePrice to update the selected price history
  const handleUpdatePriceWrapper = async (id: string, price: number, notes: string, referenceUri: string, date: string, difficultyOfObtaining?: number) => {
    const success = await handleUpdatePrice(id, price, notes, referenceUri, date, difficultyOfObtaining);
    if (success && bakuganToEdit && bakuganToEdit._id === id) {
      // Update the selected price history with the updated price history after a delay
      // to ensure the server has time to process the update
      setTimeout(() => {
        setSelectedPriceHistory(priceHistories[id] || []);
      }, 300);
    }
    return success;
  };

  // Add a new Bakugan (admin only)
  const handleAddBakugan = async (
    names: string[],
    size: string,
    element: string,
    specialProperties: string,
    series: string,
    imageUrl: string,
    currentPrice: number,
    referenceUri: string,
    date: string,
    difficultyOfObtaining?: number
  ) => {
    try {
      const response = await fetch('/api/bakugan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          names,
          size,
          element,
          specialProperties,
          series,
          imageUrl,
          currentPrice,
          referenceUri,
          date, // Include the date field in the request body
          difficultyOfObtaining, // Include the difficultyOfObtaining field
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add Bakugan');
      }

      // Get the newly added Bakugan data
      const newBakugan = await response.json();
      
      // Show success message
      setError('Bakugan added successfully!');
      
      // Reset form (AddBakuganForm handles this internally)
      
      // First switch to edit tab, then refresh data with a longer delay to ensure UI updates
      setActiveTab('edit');
      
      // Use setTimeout with a longer delay to ensure the tab switch happens first
      // and the server has time to process the new data
      setTimeout(async () => {
        await fetchBakuganItems();
      }, 500);
    } catch (err: any) {
      console.error('Error adding Bakugan:', err);
      setError(err.message || 'Failed to add Bakugan');
    }
  };

  // Handle logout
  const handleLogout = async () => {
    await signOut({ callbackUrl: '/auth/signin' });
  };

  // Show loading while checking authentication
  if (status === 'loading') {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Not authenticated or not admin - redirect
  if (!session || !session.user?.isAdmin) {
    return null; // Will redirect in useEffect
  }

  // Admin is verified
  return (
    <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-300 via-blue-500 to-blue-600 animate-gradient-x">
          Admin Dashboard
        </h1>
        <div className="flex items-center space-x-4">
          <span className="text-gray-300">Welcome, {session.user.name || session.user.email}</span>

        </div>
      </div>
      
      {/* Tab Navigation */}
      <div className="mb-8 border-b border-gray-700">
        <nav className="flex flex-wrap space-x-2 md:space-x-4">
          <button
            onClick={() => {
              setActiveTab('add');
            }}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'add'
                ? 'bg-blue-600/20 text-blue-300 border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            Add New Bakugan
          </button>
          <button
            onClick={() => {
              setActiveTab('edit');
              // Refresh data when switching to edit tab with a longer delay to ensure UI updates
              setTimeout(async () => {
                await fetchBakuganItems();
              }, 500);
            }}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'edit'
                ? 'bg-purple-600/20 text-purple-300 border-b-2 border-purple-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            Edit or Delete Bakugan
          </button>
          <button
            onClick={() => setActiveTab('recommendations')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'recommendations'
                ? 'bg-green-600/20 text-green-300 border-b-2 border-green-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            Manage Recommendations
          </button>
          <button
            onClick={() => setActiveTab('bakutech')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'bakutech'
                ? 'bg-yellow-600/20 text-yellow-300 border-b-2 border-yellow-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            BakuTech Recommendations
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'users'
                ? 'bg-indigo-600/20 text-indigo-300 border-b-2 border-indigo-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            User Management
          </button>
          <button
            onClick={() => setActiveTab('kyc')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'kyc'
                ? 'bg-orange-600/20 text-orange-300 border-b-2 border-orange-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            KYC Management
          </button>
          <button
            onClick={() => setActiveTab('topup')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'topup'
                ? 'bg-green-600/20 text-green-300 border-b-2 border-green-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            TopUp Management
          </button>
          <button
            onClick={() => setActiveTab('post-auction')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'post-auction'
                ? 'bg-red-600/20 text-red-300 border-b-2 border-red-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            Post-Auction Management
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-3 font-medium text-sm rounded-t-lg ${
              activeTab === 'settings'
                ? 'bg-cyan-600/20 text-cyan-300 border-b-2 border-cyan-500'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800/30'
            }`}
          >
            Platform Settings
          </button>
        </nav>
      </div>
      
      {error && (
        <div className={`mb-8 p-4 rounded-xl text-center ${
          error.includes('success') 
            ? 'bg-green-500/20 border border-green-500/50 text-green-300' 
            : 'bg-red-500/20 border border-red-500/50 text-red-300'
        }`}>
          <p className="font-semibold">{error.includes('success') ? error : `Error: ${error}`}</p>
        </div>
      )}
      
      {/* Tab Content */}
      {activeTab === 'add' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-300 via-blue-500 to-blue-600 animate-gradient-x mb-6">
            Add New Bakugan
          </h2>
          <AddBakuganForm onAddBakugan={handleAddBakugan} />
        </div>
      )}
      
      {activeTab === 'edit' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-300 via-purple-500 to-purple-600 animate-gradient-x mb-6">
            Edit or Delete Bakugan
          </h2>
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
            <p className="text-gray-300 mb-4">
              Select a Bakugan to edit its details or delete it from the database.
            </p>
            
            {/* Search and Filter Section */}
            <div className="mb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                {/* Name Search with Suggestions */}
                <div className="relative">
                  <label htmlFor="nameFilter" className="block text-sm font-medium text-gray-300 mb-1">
                    Search by Name
                  </label>
                  <input
                    type="text"
                    id="nameFilter"
                    value={filters.nameFilter}
                    onChange={(e) => updateFilter('nameFilter', e.target.value)}
                    onFocus={() => setShowSuggestions(true)}
                    className="w-full px-4 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-purple-500 focus:border-purple-500 text-white"
                    placeholder="Enter Bakugan name"
                  />
                  
                  {/* Name Suggestions Dropdown */}
                  {showSuggestions && nameSuggestions.length > 0 && (
                    <div 
                      className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg max-h-60 overflow-y-auto"
                    >
                      {nameSuggestions.map((name, index) => (
                        <div
                          key={index}
                          className="px-4 py-2 hover:bg-gray-700 cursor-pointer text-gray-300"
                          onClick={() => {
                            updateFilter('nameFilter', name);
                            setShowSuggestions(false);
                          }}
                        >
                          {name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Element Filter */}
                <div>
                  <label htmlFor="elementFilter" className="block text-sm font-medium text-gray-300 mb-1">
                    Filter by Element
                  </label>
                  <select
                    id="elementFilter"
                    value={filters.elementFilter}
                    onChange={(e) => updateFilter('elementFilter', e.target.value)}
                    className="w-full px-4 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-purple-500 focus:border-purple-500 text-white"
                  >
                    <option value="">All Elements</option>
                    <option value="Pyrus">Pyrus</option>
                    <option value="Aquos">Aquos</option>
                    <option value="Ventus">Ventus</option>
                    <option value="Subterra">Subterra</option>
                    <option value="Haos">Haos</option>
                    <option value="Darkus">Darkus</option>
                  </select>
                </div>
                
                {/* Series Filter */}
                <div>
                  <label htmlFor="seriesFilter" className="block text-sm font-medium text-gray-300 mb-1">
                    Filter by Series
                  </label>
                  <select
                    id="seriesFilter"
                    value={filters.filterMode}
                    onChange={(e) => updateFilter('filterMode', e.target.value as any)}
                    className="w-full px-4 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-purple-500 focus:border-purple-500 text-white"
                  >
                    <option value="all">All Series</option>
                    <option value="battle-brawlers">Battle Brawlers Vol.1</option>
                    <option value="new-vestroia">New Vestroia Vol.2</option>
                    <option value="gundalian-invaders">Gundalian Invaders Vol.3</option>
                    <option value="mechtanium-surge">Mechtanium Surge Vol.4</option>
                    <option value="bakutech">BakuTech</option>
                  </select>
                </div>
              </div>
              
              {/* Pagination Controls */}
              <div className="flex justify-between items-center mt-4">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-400">Items per page:</span>
                  <select
                    value={pagination.limit}
                    onChange={(e) => updatePagination(1, parseInt(e.target.value))}
                    className="bg-gray-800 border border-gray-700 text-white text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 px-2 py-1"
                  >
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => updatePagination(Math.max(1, pagination.page - 1))}
                    disabled={pagination.page <= 1}
                    className="px-3 py-1 rounded-lg bg-gray-800 text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-400">
                    Page {pagination.page} of {Math.max(1, pagination.pages)}
                  </span>
                  <button
                    onClick={() => updatePagination(Math.min(pagination.pages, pagination.page + 1))}
                    disabled={pagination.page >= pagination.pages}
                    className="px-3 py-1 rounded-lg bg-gray-800 text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
            
            <AdminBakuganTable 
              filteredItems={filteredItems}
              loading={loading}
              error={bakuganError}
              onEdit={handleEditBakugan}
              onDelete={handleDeleteBakuganWrapper}
              onUpdatePrice={handleUpdateBakuganPrice}
              onRefresh={fetchBakuganItems}
            />
          </div>
        </div>
      )}
      
      {activeTab === 'recommendations' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-300 via-green-500 to-green-600 animate-gradient-x mb-6">
            Manage Recommendations
          </h2>
          <ManageRecommendations />
        </div>
      )}
      
      {activeTab === 'bakutech' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-yellow-300 via-yellow-500 to-yellow-600 animate-gradient-x mb-6">
            BakuTech Recommendations
          </h2>
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
            <p className="text-gray-300 mb-4">
              Manage your recommended BakuTech items. These will be displayed in the BakuTech recommendations section.
            </p>
            <Link 
              href="/bakumania/admin/add"
              className="inline-block px-4 py-2 rounded-lg bg-yellow-600/30 text-yellow-300 border border-yellow-600/30 hover:bg-yellow-600/50 transition-colors mb-6"
            >
              Add New BakuTech
            </Link>
            
            <div className="mt-4">
              <ManageBakutechRecommendations />
            </div>
          </div>
        </div>
      )}
      
      {activeTab === 'users' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 via-indigo-500 to-indigo-600 animate-gradient-x mb-6">
            User Management
          </h2>
          <UserManagement />
        </div>
      )}
      
      {activeTab === 'kyc' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-orange-300 via-orange-500 to-orange-600 animate-gradient-x mb-6">
            KYC Management
          </h2>
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
            <p className="text-gray-300 mb-4">
              Review and manage user KYC (Know Your Customer) submissions. You can approve or reject identity verification requests.
            </p>
            <Link 
              href="/admin/kyc"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-orange-600 text-white font-medium hover:bg-orange-500 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Manage KYC Submissions
            </Link>
          </div>
        </div>
      )}

      {activeTab === 'topup' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-300 via-green-500 to-green-600 animate-gradient-x mb-6">
            TopUp Management
          </h2>
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
            <p className="text-gray-300 mb-4">
              Review and process user top-up requests. You can approve or reject deposit requests from users.
            </p>
            <Link 
              href="/admin/topup"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-green-600 text-white font-medium hover:bg-green-500 transition-colors focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              Manage TopUp Requests
            </Link>
          </div>
        </div>
      )}

      {activeTab === 'post-auction' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-red-300 via-red-500 to-red-600 animate-gradient-x mb-6">
            Post-Auction Management
          </h2>
          <div className="space-y-6">
            {/* Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-red-500/20 to-red-600/10 backdrop-blur-xl rounded-xl p-6 border border-red-500/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-red-300">Active Disputes</h3>
                    <p className="text-2xl font-bold text-white mt-2">
                      {activityLoading ? '...' : activityStats.activeDisputes}
                    </p>
                    <p className="text-red-200 text-sm mt-1">Requires attention</p>
                  </div>
                  <div className="p-3 bg-red-500/20 rounded-lg">
                    <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-yellow-500/20 to-yellow-600/10 backdrop-blur-xl rounded-xl p-6 border border-yellow-500/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-yellow-300">Pending Payments</h3>
                    <p className="text-2xl font-bold text-white mt-2">
                      {activityLoading ? '...' : activityStats.pendingPayments}
                    </p>
                    <p className="text-yellow-200 text-sm mt-1">Awaiting release</p>
                  </div>
                  <div className="p-3 bg-yellow-500/20 rounded-lg">
                    <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-green-500/20 to-green-600/10 backdrop-blur-xl rounded-xl p-6 border border-green-500/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-green-300">Completed Today</h3>
                    <p className="text-2xl font-bold text-white mt-2">
                      {activityLoading ? '...' : activityStats.completedToday}
                    </p>
                    <p className="text-green-200 text-sm mt-1">Successfully resolved</p>
                  </div>
                  <div className="p-3 bg-green-500/20 rounded-lg">
                    <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Main Management Panel */}
            <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-semibold text-white mb-2">Post-Auction Transaction Management</h3>
                  <p className="text-gray-300">
                    Manage post-auction transactions, resolve disputes between buyers and sellers, handle payment issues, shipping disputes, and transaction completion.
                  </p>
                </div>
                <Link 
                  href="/admin/post-auction"
                  className="inline-flex items-center px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-500 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  View All Disputes
                </Link>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <button className="p-4 bg-blue-600/20 border border-blue-600/30 rounded-lg hover:bg-blue-600/30 transition-colors text-left">
                  <div className="flex items-center mb-2">
                    <svg className="w-5 h-5 text-blue-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    <span className="text-blue-300 font-medium">Review Disputes</span>
                  </div>
                  <p className="text-gray-400 text-sm">Check pending dispute cases</p>
                </button>

                <button className="p-4 bg-green-600/20 border border-green-600/30 rounded-lg hover:bg-green-600/30 transition-colors text-left">
                  <div className="flex items-center mb-2">
                    <svg className="w-5 h-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                    <span className="text-green-300 font-medium">Release Payments</span>
                  </div>
                  <p className="text-gray-400 text-sm">Process seller payments</p>
                </button>

                <button className="p-4 bg-purple-600/20 border border-purple-600/30 rounded-lg hover:bg-purple-600/30 transition-colors text-left">
                  <div className="flex items-center mb-2">
                    <svg className="w-5 h-5 text-purple-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <span className="text-purple-300 font-medium">Send Messages</span>
                  </div>
                  <p className="text-gray-400 text-sm">Communicate with users</p>
                </button>

                <button className="p-4 bg-orange-600/20 border border-orange-600/30 rounded-lg hover:bg-orange-600/30 transition-colors text-left">
                  <div className="flex items-center mb-2">
                    <svg className="w-5 h-5 text-orange-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <span className="text-orange-300 font-medium">View Reports</span>
                  </div>
                  <p className="text-gray-400 text-sm">Transaction analytics</p>
                </button>
              </div>

              {/* Recent Activity */}
              <div className="border-t border-gray-700 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-semibold text-white">Recent Activity</h4>
                  <button
                    onClick={fetchRecentActivity}
                    disabled={activityLoading}
                    className="px-3 py-1 text-sm bg-blue-600/20 text-blue-300 border border-blue-600/30 rounded-lg hover:bg-blue-600/30 transition-colors disabled:opacity-50"
                  >
                    {activityLoading ? '⟳' : '↻'} Refresh
                  </button>
                </div>
                {activityLoading ? (
                  <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg animate-pulse">
                        <div className="flex items-center">
                          <div className="w-2 h-2 bg-gray-600 rounded-full mr-3"></div>
                          <div>
                            <div className="h-4 bg-gray-600 rounded w-32 mb-1"></div>
                            <div className="h-3 bg-gray-700 rounded w-48"></div>
                          </div>
                        </div>
                        <div className="h-3 bg-gray-700 rounded w-16"></div>
                      </div>
                    ))}
                  </div>
                ) : recentActivity.length > 0 ? (
                  <div className="space-y-3">
                    {recentActivity.map((activity) => {
                      const getStatusColor = (status: string) => {
                        switch (status) {
                          case 'disputed': return 'bg-red-500';
                          case 'completed': return 'bg-green-500';
                          case 'payment_confirmed': return 'bg-blue-500';
                          case 'payment_pending': return 'bg-yellow-500';
                          case 'shipped': return 'bg-purple-500';
                          case 'delivered': return 'bg-emerald-500';
                          default: return 'bg-gray-500';
                        }
                      };

                      const getStatusText = (status: string) => {
                        switch (status) {
                          case 'disputed': return 'Dispute opened';
                          case 'completed': return 'Transaction completed';
                          case 'payment_confirmed': return 'Payment confirmed';
                          case 'payment_pending': return 'Payment pending';
                          case 'shipped': return 'Item shipped';
                          case 'delivered': return 'Item delivered';
                          default: return 'Status updated';
                        }
                      };

                      return (
                        <div
                          key={activity._id}
                          onClick={() => handleActivityClick(activity._id)}
                          className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg hover:bg-gray-700/50 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center">
                            <div className={`w-2 h-2 ${getStatusColor(activity.status)} rounded-full mr-3`}></div>
                            <div>
                              <p className="text-white font-medium">{getStatusText(activity.status)}</p>
                              <p className="text-gray-400 text-sm">
                                {activity.auction?.bakugan?.name || 'Bakugan'} - 
                                {activity.disputeReason && ` ${activity.disputeReason}`}
                                {activity.auction?.currentPrice && ` ฿${activity.auction.currentPrice.toLocaleString()}`}
                              </p>
                            </div>
                          </div>
                          <span className="text-gray-400 text-sm">
                            {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true, locale: enUS })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-gray-400 mb-2">📋</div>
                    <p className="text-gray-400">No recent activity found</p>
                  </div>
                )}
              </div>

              {/* Additional Features */}
              <div className="border-t border-gray-700 pt-6 mt-6">
                <h4 className="text-lg font-semibold text-white mb-4">Management Tools</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-gray-800/30 rounded-lg border border-gray-700">
                    <h5 className="font-medium text-white mb-2">Automated Actions</h5>
                    <p className="text-gray-400 text-sm mb-3">Set up automatic payment releases and dispute escalation rules</p>
                    <button className="text-blue-400 hover:text-blue-300 text-sm font-medium">Configure →</button>
                  </div>

                  <div className="p-4 bg-gray-800/30 rounded-lg border border-gray-700">
                    <h5 className="font-medium text-white mb-2">Bulk Operations</h5>
                    <p className="text-gray-400 text-sm mb-3">Process multiple transactions and disputes simultaneously</p>
                    <button className="text-blue-400 hover:text-blue-300 text-sm font-medium">Access →</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="mb-12">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-300 via-cyan-500 to-cyan-600 animate-gradient-x mb-6">
            Platform Settings
          </h2>
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
            <p className="text-gray-300 mb-4">
              Manage platform-wide settings including fee rates and other configurations.
            </p>
            <Link 
              href="/admin/settings"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-cyan-600 text-white font-medium hover:bg-cyan-500 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Manage Platform Settings
            </Link>
          </div>
        </div>
      )}
      
      {/* Edit Modal */}
      {showEditModal && bakuganToEdit && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCancelEdit} // Close modal when clicking the backdrop
        >
          <div 
            className="max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()} // Prevent clicks inside the form from closing the modal
          >
            <BakuganEditForm
              id={bakuganToEdit._id}
              initialNames={bakuganToEdit.names}
              initialSize={bakuganToEdit.size}
              initialElement={bakuganToEdit.element}
              initialSpecialProperties={bakuganToEdit.specialProperties || ''}
              initialSeries={bakuganToEdit.series || ''}
              initialImageUrl={bakuganToEdit.imageUrl || ''}
              initialReferenceUri={bakuganToEdit.referenceUri || ''}
              initialDifficultyOfObtaining={priceHistories[bakuganToEdit._id]?.[0]?.difficultyOfObtaining || 5}
              onUpdateDetails={handleUpdateDetails}
              onCancel={handleCancelEdit}
            />
          </div>
        </div>
      )}
      
      {/* Price History Modal */}
      {showPriceModal && bakuganToEdit && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCancelPriceHistory} // Close modal when clicking the backdrop
        >
          <div 
            className="max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()} // Prevent clicks inside the form from closing the modal
          >
            <PriceHistoryManager
              bakugan={bakuganToEdit}
              priceHistory={selectedPriceHistory}
              onUpdatePrice={handleUpdatePriceWrapper}
              onClose={handleCancelPriceHistory}
              onDeletePriceHistory={handleDeletePriceHistoryWrapper}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Export the admin page component
export default function AdminPage() {
  return <AdminContent />;
}

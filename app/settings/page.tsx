'use client';

import { useState, useEffect } from 'react';
import { useSession, getSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import KYCSection from '../components/KYCSection';
import BankInformation from '../components/BankInformation';
import TopUpForm from '../components/TopUpForm';
import ShippingAddressSection from '../components/ShippingAddressSection';

type TabType = 'profile' | 'security' | 'subscription' | 'shipping' | 'verification' | 'bank' | 'history';

type HistorySubTab = 'bidding' | 'deposit-withdraw';

type BankSubTab = 'information' | 'topup';

const UserSettingsPage = () => {
  const { data: session, update, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabType>('profile');
  const [activeHistoryTab, setActiveHistoryTab] = useState<HistorySubTab>('bidding');
  const [activeBankTab, setActiveBankTab] = useState<BankSubTab>('information');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [transactionFilters, setTransactionFilters] = useState({
    startDate: '',
    endDate: '',
    status: '',
    specificType: ''
  });
  const [name, setName] = useState('');
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(true);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [subscription, setSubscription] = useState<{ 
    subscriptionPlan: 'free' | 'pro' | 'elite', 
    subscriptionExpiry: string | null 
  }>({ subscriptionPlan: 'free', subscriptionExpiry: null });
  const [kycData, setKycData] = useState<any>(null);
  const [showTopupForm, setShowTopupForm] = useState(false);

  // Handle URL parameters for tab navigation
  useEffect(() => {
    const tab = searchParams.get('tab') as TabType;
    const subtab = searchParams.get('subtab') as HistorySubTab;
    const action = searchParams.get('action');
    
    if (tab && ['profile', 'security', 'subscription', 'verification', 'bank', 'history'].includes(tab)) {
      setActiveTab(tab);
    }
    
    if (subtab && ['bidding', 'deposit-withdraw'].includes(subtab)) {
      setActiveHistoryTab(subtab);
    }

    // Handle topup action
    if (action === 'topup' && tab === 'bank') {
      setShowTopupForm(true);
    }
  }, [searchParams]);

  // Fetch KYC data when bank tab is active
  useEffect(() => {
    if (activeTab === 'bank') {
      fetchKYCData();
    }
  }, [activeTab]);

  const fetchKYCData = async () => {
    try {
      const response = await fetch('/api/user/kyc');
      if (response.ok) {
        const data = await response.json();
        setKycData(data);
      }
    } catch (error) {
      console.error('Error fetching KYC data:', error);
    }
  };

  useEffect(() => {
    const initSession = async () => {
      try {
        const session = await getSession();
        if (!session) {
          router.push('/auth/signin?callbackUrl=/settings');
        } else {
          if (session.user?.name) {
            setName(session.user.name);
          }
          if (session.user?.image) {
            setProfileImage(session.user.image);
          }
          
          // Fetch subscription data
          try {
            const response = await fetch('/api/user/subscription');
            if (response.ok) {
              const data = await response.json();
              setSubscription(data);
            }
          } catch (error) {
            console.error('Error fetching subscription data:', error);
          }
          
          setLoading(false);
        }
      } catch (error) {
        console.error('Error initializing session:', error);
        setLoading(false);
      }
    };

    if (status === 'loading') {
      // Wait for the status to resolve
      return;
    } else if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=/settings');
    } else if (status === 'authenticated' && session?.user?.name) {
      setName(session.user.name);
      if (session.user?.image) {
        setProfileImage(session.user.image);
      }
      
      // Fetch subscription data
      fetch('/api/user/subscription')
        .then(response => {
          if (response.ok) return response.json();
          throw new Error('Failed to fetch subscription data');
        })
        .then(data => {
          setSubscription(data);
        })
        .catch(error => {
          console.error('Error fetching subscription data:', error);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      initSession();
    }
  }, [session, status, router]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      setMessage({ type: 'error', text: 'Please select a JPEG or PNG image' });
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Image size must be less than 5MB' });
      return;
    }

    setSelectedFile(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
    setMessage({ type: '', text: '' });
  };

  const handleRemoveImage = async () => {
    setSelectedFile(null);
    setImagePreview(null);
    setProfileImage(null);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      let imageUrl = profileImage;

      // Upload new image if selected
      if (selectedFile) {
        setUploadingImage(true);
        const formData = new FormData();
        formData.append('file', selectedFile);

        const uploadResponse = await fetch('/api/user/profile/upload-image', {
          method: 'POST',
          body: formData,
        });

        if (!uploadResponse.ok) {
          const uploadError = await uploadResponse.json();
          throw new Error(uploadError.error || 'Failed to upload image');
        }

        const uploadData = await uploadResponse.json();
        imageUrl = uploadData.url;
        setUploadingImage(false);
      }

      // Update profile
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, image: imageUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update profile');
      }

      setMessage({ type: 'success', text: 'Profile updated successfully' });
      setProfileImage(imageUrl);
      setSelectedFile(null);
      setImagePreview(null);
      
      // Update session to reflect changes
      await update({ name, image: imageUrl });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
      setUploadingImage(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    // Validate passwords
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match' });
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/user/change-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to change password');
      }

      setMessage({ type: 'success', text: 'Password changed successfully' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleVerificationNeeded = () => {
    setActiveTab('verification');
  };

  // Fetch transactions when history tab is active or filters change
  useEffect(() => {
    if (activeTab === 'history') {
      fetchTransactions();
    }
  }, [activeTab, activeHistoryTab, transactionFilters]);

  const fetchTransactions = async () => {
    setTransactionLoading(true);
    try {
      let typeFilter = activeHistoryTab === 'bidding' 
        ? 'bid_deposit,bid_refund,bid_loss_refund,payment_received,payment,auction_completed,platform_fee,seller_payout' 
        : 'deposit,withdraw,topup';
      
      // Override with specific type if selected
      if (transactionFilters.specificType) {
        typeFilter = transactionFilters.specificType;
      }
      
      const params = new URLSearchParams({ type: typeFilter });
      if (transactionFilters.startDate) params.append('startDate', transactionFilters.startDate);
      if (transactionFilters.endDate) params.append('endDate', transactionFilters.endDate);
      if (transactionFilters.status) params.append('status', transactionFilters.status);
      
      const response = await fetch(`/api/user/transactions?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        const transactions = data.transactions || [];
        
        // Deduplicate transactions based on user, type, auction, and amount
        const uniqueTransactions = transactions.filter((transaction: any, index: number, self: any[]) => {
          return index === self.findIndex((t: any) => (
            t.user === transaction.user &&
            t.type === transaction.type &&
            t.auction?._id === transaction.auction?._id &&
            t.amount === transaction.amount &&
            t.description === transaction.description
          ));
        });
        
        setTransactions(uniqueTransactions);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setTransactionLoading(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      let typeFilter = activeHistoryTab === 'bidding' 
        ? 'bid_deposit,bid_refund,bid_loss_refund,payment_received,payment,auction_completed,platform_fee,seller_payout' 
        : 'deposit,withdraw,topup';
      
      // Override with specific type if selected
      if (transactionFilters.specificType) {
        typeFilter = transactionFilters.specificType;
      }
      
      const params = new URLSearchParams({ 
        type: typeFilter,
        export: 'csv'
      });
      if (transactionFilters.startDate) params.append('startDate', transactionFilters.startDate);
      if (transactionFilters.endDate) params.append('endDate', transactionFilters.endDate);
      if (transactionFilters.status) params.append('status', transactionFilters.status);
      
      const response = await fetch(`/api/user/transactions?${params.toString()}`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transactions_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Error exporting CSV:', error);
      setMessage({ type: 'error', text: 'Failed to export CSV' });
    }
  };

  const handleClearFilters = () => {
    setTransactionFilters({
      startDate: '',
      endDate: '',
      status: '',
      specificType: ''
    });
  };

  const getTransactionTypeDisplay = (type: string) => {
    switch (type) {
      case 'bid_deposit': return 'Bid Deposit';
      case 'bid_refund': return 'Bid Refund';
      case 'bid_loss_refund': return 'Bid Loss Refund';
      case 'payment_received': return 'Payment Received';
      case 'payment': return 'Final Payment';
      case 'deposit': return 'Deposit';
      case 'withdraw': return 'Withdraw';
      case 'topup': return 'Top Up (Deposit)';
      case 'topup_request': return 'Top Up Request';
      case 'auction_completed': return 'Sale Amount Received';
      case 'platform_fee': return 'Platform Fee';
      case 'seller_payout': return 'Seller Payout';
      default: return type;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-400';
      case 'pending': return 'text-yellow-400';
      case 'failed': return 'text-red-400';
      case 'cancelled': return 'text-gray-400';
      default: return 'text-gray-400';
    }
  };

  const tabs = [
    {
      id: 'profile' as TabType,
      name: 'Profile',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    },
    {
      id: 'shipping' as TabType,
      name: 'Shipping',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    {
      id: 'security' as TabType,
      name: 'Security',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      )
    },
    {
      id: 'subscription' as TabType,
      name: 'Subscription',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
        </svg>
      )
    },
    {
      id: 'bank' as TabType,
      name: 'Bank',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
      )
    },
    {
      id: 'history' as TabType,
      name: 'History',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      id: 'verification' as TabType,
      name: 'Verification',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      )
    }
  ];

  if (status === 'loading' || (status === 'authenticated' && loading)) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-blue-400 mb-2">User Settings</h1>
        <p className="text-gray-400">Manage your account settings and preferences</p>
      </div>
      
      {message.text && (
        <div 
          className={`mb-6 p-4 rounded-lg ${
            message.type === 'error' 
              ? 'bg-red-900/20 text-red-300 border border-red-800' 
              : 'bg-green-900/20 text-green-300 border border-green-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="mb-8">
        <div className="border-b border-gray-700">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="min-h-[500px]">
        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
              <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Profile Information
              </h3>
              
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                {/* Profile Image Section */}
                <div className="flex flex-col items-center mb-6">
                  <div className="relative">
                    {/* Profile Image Display */}
                    <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-700 border-4 border-gray-600 flex items-center justify-center">
                      {imagePreview || profileImage ? (
                        <img 
                          src={imagePreview || profileImage || ''} 
                          alt="Profile" 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      )}
                    </div>

                    {/* Upload Button Overlay */}
                    <label 
                      htmlFor="profile-image-upload" 
                      className="absolute bottom-0 right-0 bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-full cursor-pointer transition-colors shadow-lg"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <input
                        id="profile-image-upload"
                        type="file"
                        accept="image/jpeg,image/jpg,image/png"
                        onChange={handleImageSelect}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {/* Image Actions */}
                  <div className="mt-3 flex gap-2">
                    <label 
                      htmlFor="profile-image-upload"
                      className="text-sm text-blue-400 hover:text-blue-300 cursor-pointer transition-colors"
                    >
                      Change Photo
                    </label>
                    {(imagePreview || profileImage) && (
                      <>
                        <span className="text-gray-500">•</span>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="text-sm text-red-400 hover:text-red-300 transition-colors"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {uploadingImage && (
                    <p className="text-xs text-blue-400 mt-2">Uploading image...</p>
                  )}
                </div>
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={session.user?.email || ''}
                    className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-gray-400 focus:outline-none cursor-not-allowed"
                    disabled
                  />
                  <p className="mt-1 text-xs text-gray-400">Email cannot be changed</p>
                </div>
                
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Updating...' : 'Update Profile'}
                </button>
              </form>
            </div>
          </div>
        )}
        {/* Shipping Tab */}
        {activeTab === 'shipping' && (
          <div className="space-y-6">
            <ShippingAddressSection isActive={activeTab === 'shipping'} />
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
              <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
                Change Password
              </h3>
              
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-300 mb-1">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? "text" : "password"}
                      id="currentPassword"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-300"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    >
                      {showCurrentPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                          <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                
                <div>
                  <label htmlFor="newPassword" className="block text-sm font-medium text-gray-300 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      id="newPassword"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-300"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                          <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                
                <div>
                  <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-300 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      id="confirmPassword"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-300"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                          <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Changing...' : 'Change Password'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Subscription Tab */}
        {activeTab === 'subscription' && (
          <div className="space-y-6">
            <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
              <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
                Subscription Plan
              </h3>
              
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-gray-300 mb-1">Current Plan</p>
                  <div className="flex items-center">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      subscription.subscriptionPlan === 'elite' 
                        ? 'bg-purple-900/30 text-purple-300 border border-purple-700' 
                        : subscription.subscriptionPlan === 'pro'
                          ? 'bg-blue-900/30 text-blue-300 border border-blue-700'
                          : 'bg-gray-700/30 text-gray-300 border border-gray-600'
                    }`}>
                      {subscription.subscriptionPlan === 'elite' 
                        ? 'Elite' 
                        : subscription.subscriptionPlan === 'pro' 
                          ? 'Pro' 
                          : 'Free'}
                    </span>
                  </div>
                </div>
                
                {subscription.subscriptionExpiry && subscription.subscriptionPlan !== 'free' && (
                  <div>
                    <p className="text-sm font-medium text-gray-300 mb-1">Expires On</p>
                    <p className="text-white">
                      {format(new Date(subscription.subscriptionExpiry), 'MMMM d, yyyy')}
                    </p>
                  </div>
                )}
                
                <div className="pt-2">
                  <Link 
                    href="/pricing" 
                    className="inline-flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 text-white font-medium hover:from-blue-500 hover:to-blue-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {subscription.subscriptionPlan === 'free' 
                      ? 'Upgrade Plan' 
                      : 'Manage Subscription'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bank Tab */}
        {activeTab === 'bank' && (
          <div className="space-y-6">
            <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
              <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
                Bank & Top Up
              </h3>
              
              {/* Bank Sub-tab Navigation */}
              <div className="mb-6">
                <div className="border-b border-gray-600">
                  <nav className="-mb-px flex space-x-8">
                    <button
                      onClick={() => setActiveBankTab('information')}
                      className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeBankTab === 'information'
                          ? 'border-blue-500 text-blue-400'
                          : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      Bank Information
                    </button>
                    <button
                      onClick={() => setActiveBankTab('topup')}
                      className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeBankTab === 'topup'
                          ? 'border-blue-500 text-blue-400'
                          : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      Top Up
                    </button>
                  </nav>
                </div>
              </div>

              {/* Bank Sub-tab Content */}
              {activeBankTab === 'information' && (
                <BankInformation onVerificationNeeded={handleVerificationNeeded} />
              )}

              {activeBankTab === 'topup' && (
                <div>
                  {/* Show TopUp Form if user has approved KYC */}
                  {kycData?.kycStatus === 'approved' && kycData.bankName ? (
                    <TopUpForm 
                      userBankInfo={{
                        bankName: kycData.bankName,
                        accountName: kycData.accountName,
                        accountNumber: kycData.accountNumber,
                        branchName: kycData.branchName
                      }}
                      onSuccess={() => {
                        setMessage({ type: 'success', text: 'Top Up request submitted successfully!' });
                        // Redirect to history tab to see the transaction
                        setTimeout(() => {
                          setActiveTab('history');
                          setActiveHistoryTab('deposit-withdraw');
                        }, 2000);
                      }}
                    />
                  ) : (
                    /* Show message if trying to topup without approved KYC */
                    <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-6">
                      <h3 className="text-yellow-300 font-medium mb-2 flex items-center">
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        KYC Verification Required
                      </h3>
                      <p className="text-yellow-200 mb-4">
                        You need to complete and get approved for KYC verification before you can top up your account.
                      </p>
                      <button
                        onClick={() => {
                          setActiveBankTab('information');
                          handleVerificationNeeded();
                        }}
                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-500 transition-colors"
                      >
                        Complete KYC Verification
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-blue-300 flex items-center">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Transaction History
                </h3>
                
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors text-sm font-medium"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export CSV
                </button>
              </div>
              
              {/* Sub-tab Navigation */}
              <div className="mb-6">
                <div className="border-b border-gray-600">
                  <nav className="-mb-px flex space-x-8">
                    <button
                      onClick={() => setActiveHistoryTab('bidding')}
                      className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeHistoryTab === 'bidding'
                          ? 'border-blue-500 text-blue-400'
                          : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      Bidding Transactions
                    </button>
                    <button
                      onClick={() => setActiveHistoryTab('deposit-withdraw')}
                      className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeHistoryTab === 'deposit-withdraw'
                          ? 'border-blue-500 text-blue-400'
                          : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      Deposit - Withdraw
                    </button>
                  </nav>
                </div>
              </div>

              {/* Filters Section */}
              <div className="mb-6 p-4 bg-gray-700/30 rounded-lg border border-gray-600">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-medium text-gray-300 flex items-center">
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                    Filters
                  </h4>
                  <button
                    onClick={handleClearFilters}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Clear All
                  </button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Date Range */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={transactionFilters.startDate}
                      onChange={(e) => setTransactionFilters(prev => ({ ...prev, startDate: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">End Date</label>
                    <input
                      type="date"
                      value={transactionFilters.endDate}
                      onChange={(e) => setTransactionFilters(prev => ({ ...prev, endDate: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  {/* Transaction Type */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Transaction Type</label>
                    <select
                      value={transactionFilters.specificType}
                      onChange={(e) => setTransactionFilters(prev => ({ ...prev, specificType: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">All Types</option>
                      {activeHistoryTab === 'bidding' ? (
                        <>
                          <option value="bid_deposit">Bid Deposit</option>
                          <option value="bid_refund">Bid Refund</option>
                          <option value="bid_loss_refund">Bid Loss Refund</option>
                          <option value="payment">Final Payment</option>
                          <option value="payment_received">Payment Received</option>
                          <option value="auction_completed">Sale Amount Received</option>
                          <option value="platform_fee">Platform Fee</option>
                          <option value="seller_payout">Seller Payout</option>
                        </>
                      ) : (
                        <>
                          <option value="topup">Top Up</option>
                          <option value="deposit">Deposit</option>
                          <option value="withdraw">Withdraw</option>
                        </>
                      )}
                    </select>
                  </div>
                  
                  {/* Status */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Status</label>
                    <select
                      value={transactionFilters.status}
                      onChange={(e) => setTransactionFilters(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">All Status</option>
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="failed">Failed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Transaction List */}
              <div className="space-y-4">
                {transactionLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="text-center py-8">
                    <svg className="w-12 h-12 text-gray-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-gray-400 text-sm">No transactions found</p>
                    <p className="text-gray-500 text-xs mt-1">
                      {activeHistoryTab === 'bidding' 
                        ? 'Your bidding transactions will appear here' 
                        : 'Your deposit and withdraw transactions will appear here'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {transactions.map((transaction) => (
                      <div key={transaction._id} className="bg-gray-700/30 rounded-lg p-4 border border-gray-600">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <div className={`w-2 h-2 rounded-full ${
                                transaction.status === 'completed' ? 'bg-green-400' :
                                transaction.status === 'pending' ? 'bg-yellow-400' :
                                transaction.status === 'failed' ? 'bg-red-400' : 'bg-gray-400'
                              }`}></div>
                              <div>
                                <p className="text-white font-medium">
                                  {getTransactionTypeDisplay(transaction.type)}
                                </p>
                                <p className="text-gray-400 text-sm">
                                  {transaction.type === 'bid_loss_refund' && transaction.description.includes('คืนเงิน 10% จากการไม่ชนะประมูล') 
                                    ? '10% refund from unsuccessful bid' 
                                    : transaction.description}
                                </p>
                              </div>
                            </div>
                            
                            {transaction.auction && (
                              <div className="mt-2 ml-5">
                                <p className="text-gray-300 text-xs">
                                  Auction: {transaction.auction.bakugan?.name || 'Unknown Bakugan'}
                                </p>
                                {/* Show auction ID for bid-related transactions */}
                                {(transaction.type === 'bid_deposit' || transaction.type === 'bid_refund' || transaction.type === 'bid_loss_refund') && (
                                  <p className="text-gray-400 text-xs">
                                    {transaction.type === 'bid_deposit' 
                                      ? `Bid deposit for auction ${transaction.auction._id}`
                                      : transaction.type === 'bid_refund'
                                      ? `Bid refund for auction ${transaction.auction._id}`
                                      : `Bid loss refund for auction ${transaction.auction._id}`
                                    }
                                  </p>
                                )}
                              </div>
                            )}
                            
                            {/* Show bid deposit details */}
                            {transaction.type === 'bid_deposit' && transaction.metadata && (
                              <div className="mt-2 ml-5 p-2 bg-orange-900/20 border border-orange-500/30 rounded text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="text-orange-300">
                                    💰 Deposit ({transaction.metadata.depositPercentage || 10}% of bid):
                                  </span>
                                  <span className="text-orange-400 font-medium">
                                    ฿{transaction.amount.toFixed(2)}
                                  </span>
                                </div>
                                {transaction.metadata.bidAmount && (
                                  <div className="text-orange-200/70 mt-1">
                                    Original bid amount: ฿{transaction.metadata.bidAmount.toLocaleString()}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          
                          <div className="text-right">
                            <p className={`font-medium ${
                              transaction.type === 'bid_refund' || 
                              transaction.type === 'bid_loss_refund' || 
                              transaction.type === 'payment_received' || 
                              transaction.type === 'topup' ||
                              transaction.type === 'auction_completed' ||
                              transaction.type === 'seller_payout'
                                ? 'text-green-400' 
                                : 'text-red-400'
                            }`}>
                              {(transaction.type === 'bid_refund' || 
                                transaction.type === 'bid_loss_refund' || 
                                transaction.type === 'payment_received' || 
                                transaction.type === 'topup' ||
                                transaction.type === 'auction_completed' ||
                                transaction.type === 'seller_payout') ? '+' : '-'}
                              ฿{Math.abs(transaction.amount).toFixed(2)}
                            </p>
                            <p className={`text-xs ${getStatusColor(transaction.status)}`}>
                              {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
                            </p>
                            <p className="text-gray-500 text-xs mt-1">
                              {format(new Date(transaction.createdAt), 'MMM d, yyyy HH:mm')}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Verification Tab */}
        {activeTab === 'verification' && (
          <div className="space-y-6">
            <KYCSection />
          </div>
        )}
      </div>
    </div>
  );
};

export default UserSettingsPage;

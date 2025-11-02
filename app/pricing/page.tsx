'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

interface UserData {
  balance: number;
  subscriptionPlan: string;
  subscriptionExpiry: string | null;
}

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  plan: string;
  billingPeriod: string;
  price: number;
  currentBalance: number;
  remainingBalance: number;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  plan,
  billingPeriod,
  price,
  currentBalance,
  remainingBalance
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-2xl p-6 max-w-md w-full mx-4 border border-gray-700">
        <h3 className="text-xl font-bold text-white mb-4">Confirm Subscription Upgrade</h3>
        
        <div className="space-y-3 mb-6">
          <div className="flex justify-between">
            <span className="text-gray-300">Plan:</span>
            <span className="text-white font-medium">{plan.charAt(0).toUpperCase() + plan.slice(1)} ({billingPeriod})</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-300">Price:</span>
            <span className="text-white font-medium">{price.toFixed(2)} THB</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-300">Current Balance:</span>
            <span className="text-white font-medium">{currentBalance.toFixed(2)} THB</span>
          </div>
          <div className="border-t border-gray-700 pt-3">
            <div className="flex justify-between">
              <span className="text-gray-300">Remaining Balance:</span>
              <span className="text-green-400 font-medium">{remainingBalance.toFixed(2)} THB</span>
            </div>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            onClick={onClose}
            className="flex-1 py-2 px-4 rounded-xl bg-gray-700 text-white font-medium hover:bg-gray-600 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2 px-4 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-500 transition-colors"
          >
            Confirm Upgrade
          </button>
        </div>
      </div>
    </div>
  );
};

const PricingPage = () => {
  const { data: session } = useSession();
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<{plan: string, billingPeriod: string, price: number} | null>(null);

  // Calculate discounts
  const proYearlyDiscount = 15; // 15.46% rounded to 15%
  const eliteYearlyDiscount = 16; // 15.97% rounded to 16%

  // Updated pricing with Elite Plan 4x increase
  const prices = {
    pro: {
      monthly: 69,
      yearly: 700
    },
    elite: {
      monthly: 476, // 119 * 4 = 476 THB
      yearly: 4800  // 1200 * 4 = 4800 THB
    }
  };

  // Fetch user data
  useEffect(() => {
    const fetchUserData = async () => {
      if (!session) return;
      
      try {
        const [balanceRes, subscriptionRes] = await Promise.all([
          fetch('/api/user/balance'),
          fetch('/api/user/subscription')
        ]);

        if (balanceRes.ok && subscriptionRes.ok) {
          const balanceData = await balanceRes.json();
          const subscriptionData = await subscriptionRes.json();
          
          setUserData({
            balance: balanceData.user?.balance || 0,
            subscriptionPlan: subscriptionData.subscriptionPlan || 'free',
            subscriptionExpiry: subscriptionData.subscriptionExpiry
          });
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      }
    };

    fetchUserData();
  }, [session]);

  const handleUpgrade = async (plan: string) => {
    if (!session || !userData) {
      alert('Please sign in to upgrade your plan');
      return;
    }

    const price = prices[plan as keyof typeof prices][billingPeriod as keyof typeof prices.pro];
    
    // Check if user has sufficient balance
    if (userData.balance < price) {
      alert(`Insufficient balance. You need ${price.toFixed(2)} THB but only have ${userData.balance.toFixed(2)} THB. Please add ${(price - userData.balance).toFixed(2)} THB to your balance.`);
      return;
    }

    // Show confirmation modal
    setSelectedPlan({ plan, billingPeriod, price });
    setShowConfirmation(true);
  };

  const confirmUpgrade = async () => {
    if (!selectedPlan || !userData) return;

    setLoading(true);
    try {
      const response = await fetch('/api/user/subscription/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan: selectedPlan.plan,
          billingPeriod: selectedPlan.billingPeriod,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert(`Successfully upgraded to ${selectedPlan.plan} plan! Your new balance is ${data.balance.toFixed(2)} THB.`);
        
        // Update user data
        setUserData(prev => prev ? {
          ...prev,
          balance: data.balance,
          subscriptionPlan: data.subscription.plan,
          subscriptionExpiry: data.subscription.expiry
        } : null);
        
        setShowConfirmation(false);
        setSelectedPlan(null);
      } else {
        alert(data.error || 'Failed to upgrade subscription');
      }
    } catch (error) {
      console.error('Error upgrading subscription:', error);
      alert('An error occurred while upgrading your subscription');
    } finally {
      setLoading(false);
    }
  };

  const closeConfirmation = () => {
    setShowConfirmation(false);
    setSelectedPlan(null);
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-300 via-blue-500 to-blue-600">
          Choose Your Bakugan Plan
        </h1>
        <p className="text-gray-300 max-w-2xl mx-auto">
          Select the perfect plan to enhance your Bakugan collection experience
        </p>
        
        {/* Billing period toggle */}
        <div className="mt-8 inline-flex items-center bg-gray-800 p-1 rounded-lg">
          <button
            onClick={() => setBillingPeriod('monthly')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              billingPeriod === 'monthly'
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:text-white'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingPeriod('yearly')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              billingPeriod === 'yearly'
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:text-white'
            }`}
          >
            Yearly <span className="text-xs text-blue-300 ml-1">Save up to 16%</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {/* Free Plan */}
        <div className="bg-gray-800 rounded-2xl overflow-hidden shadow-lg border border-gray-700 transition-transform hover:scale-105">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">🔓 Free Plan</h3>
              <span className="px-3 py-1 bg-gray-700 text-gray-300 rounded-full text-sm">Beginner</span>
            </div>
            <div className="mb-6">
              <div className="text-3xl font-bold text-white mb-1">Free</div>
              <p className="text-gray-400 text-sm">Start using immediately</p>
            </div>
            <div className="mb-6">
              <p className="text-gray-300 mb-2">Perfect for:</p>
              <p className="text-gray-400 text-sm">Newcomers to Bakugan or those who want to quickly check prices</p>
            </div>
            <div className="border-t border-gray-700 my-6"></div>
            <div className="space-y-3">
              <div className="flex items-start">
                <svg className="h-5 w-5 text-green-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">View latest Bakugan prices</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-green-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Filter by Bakugan series (Vol.1 Battle Brawlers)</span>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            <Link 
              href={session ? "/" : "/auth/signin"}
              className="block w-full py-3 px-4 rounded-xl bg-gray-700 text-white text-center font-medium hover:bg-gray-600 transition-colors"
            >
              {session ? "Current Plan" : "Get Started"}
            </Link>
          </div>
        </div>

        {/* Pro Plan */}
        <div className="bg-gray-800 rounded-2xl overflow-hidden shadow-lg border border-blue-600 transition-transform hover:scale-105 relative">
          <div className="absolute top-0 right-0 bg-blue-600 text-white px-3 py-1 text-xs font-bold uppercase">
            Popular
          </div>
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">💎 Pro Plan</h3>
              <span className="px-3 py-1 bg-blue-900/50 text-blue-300 rounded-full text-sm">Serious Collector</span>
            </div>
            <div className="mb-6">
              <div className="text-3xl font-bold text-white mb-1">
                {billingPeriod === 'monthly' ? '69 THB' : '700 THB'}
                <span className="text-sm font-normal text-gray-400 ml-1">
                  /{billingPeriod === 'monthly' ? 'month' : 'year'}
                </span>
              </div>
              {billingPeriod === 'yearly' && (
                <div className="text-blue-300 text-sm font-medium">
                  Save {proYearlyDiscount}%
                </div>
              )}
            </div>
            <div className="mb-6">
              <p className="text-gray-300 mb-2">Perfect for:</p>
              <p className="text-gray-400 text-sm">Collectors who want to search and manage their Bakugan collection</p>
            </div>
            <div className="border-t border-gray-700 my-6"></div>
            <div className="space-y-3">
              <div className="flex items-start text-gray-400 text-sm">
                <span className="font-medium text-gray-300 mr-2">All Free features +</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-blue-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Advanced filters by element, price range, and more</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-blue-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Search by nicknames, alternative names, and phonetics</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-blue-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Favorites: Save Bakugan you're interested in for later</span>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            {session && userData ? (
              <button
                onClick={() => handleUpgrade('pro')}
                disabled={loading || userData.subscriptionPlan === 'pro' || userData.subscriptionPlan === 'elite'}
                className={`w-full py-3 px-4 rounded-xl text-white text-center font-medium transition-colors ${
                  userData.subscriptionPlan === 'pro' || userData.subscriptionPlan === 'elite'
                    ? 'bg-gray-600 cursor-not-allowed'
                    : userData.balance >= prices.pro[billingPeriod]
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-red-600 hover:bg-red-500'
                }`}
              >
                {loading ? 'Processing...' : 
                 userData.subscriptionPlan === 'pro' ? 'Current Plan' :
                 userData.subscriptionPlan === 'elite' ? 'Downgrade Available' :
                 userData.balance >= prices.pro[billingPeriod] ? 'Upgrade Now' : 'Insufficient Balance'}
              </button>
            ) : (
              <Link 
                href="/auth/signin"
                className="block w-full py-3 px-4 rounded-xl bg-blue-600 text-white text-center font-medium hover:bg-blue-500 transition-colors"
              >
                Sign In to Upgrade
              </Link>
            )}
          </div>
        </div>

        {/* Elite Plan */}
        <div className="bg-gray-800 rounded-2xl overflow-hidden shadow-lg border border-purple-600 transition-transform hover:scale-105">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">🚀 Elite Plan</h3>
              <span className="px-3 py-1 bg-purple-900/50 text-purple-300 rounded-full text-sm">Investment Strategist</span>
            </div>
            <div className="mb-6">
              <div className="text-3xl font-bold text-white mb-1">
                {billingPeriod === 'monthly' ? '476 THB' : '4,800 THB'}
                <span className="text-sm font-normal text-gray-400 ml-1">
                  /{billingPeriod === 'monthly' ? 'month' : 'year'}
                </span>
              </div>
              {billingPeriod === 'yearly' && (
                <div className="text-purple-300 text-sm font-medium">
                  Save {eliteYearlyDiscount}%
                </div>
              )}
            </div>
            <div className="mb-6">
              <p className="text-gray-300 mb-2">Perfect for:</p>
              <p className="text-gray-400 text-sm">Experienced collectors who want to plan investments and manage their Bakugan portfolio long-term</p>
            </div>
            <div className="border-t border-gray-700 my-6"></div>
            <div className="space-y-3">
              <div className="flex items-start text-gray-400 text-sm">
                <span className="font-medium text-gray-300 mr-2">All Pro features +</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-purple-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Portfolio Management: Organize your Bakugan collection with price history graphs</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-purple-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">AI Suggestions: Get recommendations for Bakugan to buy based on trends and popularity</span>
              </div>
              <div className="flex items-start">
                <svg className="h-5 w-5 text-purple-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-gray-300">Profile Customization: Personalize your profile with banners, badges, and display styles</span>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            {session && userData ? (
              <button
                onClick={() => handleUpgrade('elite')}
                disabled={loading || userData.subscriptionPlan === 'elite'}
                className={`w-full py-3 px-4 rounded-xl text-white text-center font-medium transition-colors ${
                  userData.subscriptionPlan === 'elite'
                    ? 'bg-gray-600 cursor-not-allowed'
                    : userData.balance >= prices.elite[billingPeriod]
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500'
                    : 'bg-red-600 hover:bg-red-500'
                }`}
              >
                {loading ? 'Processing...' : 
                 userData.subscriptionPlan === 'elite' ? 'Current Plan' :
                 userData.balance >= prices.elite[billingPeriod] ? 'Upgrade Now' : 'Insufficient Balance'}
              </button>
            ) : (
              <Link 
                href="/auth/signin"
                className="block w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-center font-medium hover:from-purple-500 hover:to-blue-500 transition-colors"
              >
                Sign In to Upgrade
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mt-16 max-w-3xl mx-auto text-center">
        <h2 className="text-2xl font-bold text-white mb-6">Frequently Asked Questions</h2>
        <div className="space-y-6 text-left">
          <div className="bg-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-medium text-white mb-2">Can I change my plan later?</h3>
            <p className="text-gray-300">Absolutely! You can upgrade or downgrade your plan at any time. Changes take effect immediately and charges will be prorated accordingly.</p>
          </div>
          <div className="bg-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-medium text-white mb-2">Are there discounts for annual payments?</h3>
            <p className="text-gray-300">Yes! You'll receive a discount when choosing annual billing. Pro Plan saves you {proYearlyDiscount}% and Elite Plan saves you {eliteYearlyDiscount}%.</p>
          </div>
          <div className="bg-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-medium text-white mb-2">Will I receive updates and new features?</h3>
            <p className="text-gray-300">Definitely! We regularly update our platform with new features and improvements. Users on all plans will automatically receive these updates.</p>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmation && selectedPlan && userData && (
        <ConfirmationModal
          isOpen={showConfirmation}
          onClose={closeConfirmation}
          onConfirm={confirmUpgrade}
          plan={selectedPlan.plan}
          billingPeriod={selectedPlan.billingPeriod}
          price={selectedPlan.price}
          currentBalance={userData.balance}
          remainingBalance={userData.balance - selectedPlan.price}
        />
      )}
    </div>
  );
};

export default PricingPage;

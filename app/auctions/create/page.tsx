'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import AuctionForm from '@/app/components/AuctionForm';
import Link from 'next/link';

interface KYCData {
  kycStatus: 'pending' | 'submitted' | 'approved' | 'rejected';
  kycRejectionReason?: string;
}

const CreateAuctionPage: React.FC = () => {
  const { data: session, status } = useSession();
  const [kycData, setKycData] = useState<KYCData | null>(null);
  const [kycLoading, setKycLoading] = useState(true);

  useEffect(() => {
    if (session) {
      fetchKYCStatus();
    }
  }, [session]);

  const fetchKYCStatus = async () => {
    try {
      const response = await fetch('/api/user/kyc');
      if (response.ok) {
        const data = await response.json();
        setKycData(data);
      }
    } catch (error) {
      console.error('Error fetching KYC status:', error);
    } finally {
      setKycLoading(false);
    }
  };

  if (status === 'loading' || kycLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="animate-pulse">
            <div className="h-10 bg-gray-800 rounded-lg w-1/2 mb-6"></div>
            <div className="h-96 bg-gray-800/50 rounded-lg mb-4"></div>
          </div>
        </div>
      </div>
    );
  }
  
  if (!session) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-8 border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
            <div className="text-center py-8">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-blue-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <h2 className="text-2xl font-bold text-blue-300 mb-2">Authentication Required</h2>
              <p className="text-gray-300 mb-6">Please sign in to create an auction</p>
              <Link 
                href="/auth/signin?callbackUrl=/auctions/create"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 inline-block"
              >
                Sign In to Continue
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Check KYC status and show appropriate UI
  if (kycData && kycData.kycStatus !== 'approved') {
    const getStatusMessage = () => {
      switch (kycData.kycStatus) {
        case 'pending':
          return 'Please complete your KYC verification to create auctions.';
        case 'submitted':
          return 'Your KYC verification is under review. Please wait for approval to create auctions.';
        case 'rejected':
          return `Your KYC verification was rejected. ${kycData.kycRejectionReason ? `Reason: ${kycData.kycRejectionReason}` : ''} Please resubmit your documents.`;
        default:
          return 'KYC verification required to create auctions.';
      }
    };

    const getStatusColor = () => {
      switch (kycData.kycStatus) {
        case 'submitted':
          return 'border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.15)]';
        case 'rejected':
          return 'border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.15)]';
        default:
          return 'border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.15)]';
      }
    };

    const getIconColor = () => {
      switch (kycData.kycStatus) {
        case 'submitted':
          return 'text-yellow-400';
        case 'rejected':
          return 'text-red-400';
        default:
          return 'text-blue-400';
      }
    };

    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className={`bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-8 border ${getStatusColor()}`}>
            <div className="text-center py-8">
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-16 w-16 mx-auto ${getIconColor()} mb-4`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <h2 className="text-2xl font-bold text-blue-300 mb-2">KYC Verification Required</h2>
              <p className="text-gray-300 mb-6">{getStatusMessage()}</p>
              <div className="space-y-4">
                <Link 
                  href="/settings"
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 inline-block"
                >
                  Complete KYC Verification
                </Link>
                <div>
                  <Link 
                    href="/auctions"
                    className="text-gray-400 hover:text-gray-300 transition-colors text-sm underline"
                  >
                    Browse Existing Auctions
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="container mx-auto px-4 py-8">
      <AuctionForm />
    </div>
  );
};

export default CreateAuctionPage;

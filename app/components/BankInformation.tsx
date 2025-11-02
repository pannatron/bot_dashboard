'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { KYCData, THAI_BANKS } from './KYC/types';

interface BankInformationProps {
  onVerificationNeeded: () => void;
}

const BankInformation: React.FC<BankInformationProps> = ({ onVerificationNeeded }) => {
  const [kycData, setKycData] = useState<KYCData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    fetchKYCData();
  }, []);

  const fetchKYCData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/user/kyc');
      
      if (!response.ok) {
        throw new Error('Failed to fetch KYC data');
      }
      
      const data = await response.json();
      setKycData(data);
    } catch (error: any) {
      console.error('Error fetching KYC data:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const getBankLogo = (bankName: string) => {
    const bank = THAI_BANKS.find(b => b.name === bankName);
    return bank?.logo || '';
  };

  const handleVerifyNow = () => {
    onVerificationNeeded();
  };

  if (loading) {
    return (
      <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
        <div className="text-center py-8">
          <div className="text-red-400 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-white mb-2">Error Loading Bank Information</h3>
          <p className="text-gray-400 mb-4">{error}</p>
          <button
            onClick={fetchKYCData}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // If KYC is approved, show bank information
  if (kycData?.kycStatus === 'approved' && kycData.bankName) {
    return (
      <div className="space-y-6">
        <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
          <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            Bank Information
          </h3>

          <div className="space-y-4">
            {/* Verification Status */}
            <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="w-5 h-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-green-300 font-medium">Verified Account</span>
              </div>
              <p className="text-green-200 text-sm mt-1">Your bank account has been successfully verified</p>
            </div>

            {/* Bank Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Bank Name</label>
                  <div className="flex items-center space-x-3 p-3 bg-gray-700/50 rounded-lg border border-gray-600">
                    {getBankLogo(kycData.bankName) && (
                      <img 
                        src={getBankLogo(kycData.bankName)} 
                        alt={kycData.bankName}
                        className="w-8 h-8 object-contain"
                      />
                    )}
                    <span className="text-white font-medium">{kycData.bankName}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Branch Name</label>
                  <div className="p-3 bg-gray-700/50 rounded-lg border border-gray-600">
                    <span className="text-white">{kycData.branchName}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Account Name</label>
                  <div className="p-3 bg-gray-700/50 rounded-lg border border-gray-600">
                    <span className="text-white">{kycData.accountName}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Account Number</label>
                  <div className="p-3 bg-gray-700/50 rounded-lg border border-gray-600">
                    <span className="text-white font-mono">
                      {kycData.accountNumber?.replace(/(.{3})/g, '$1-').slice(0, -1)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Additional Information */}
            <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
              <h4 className="text-blue-300 font-medium mb-2 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Important Information
              </h4>
              <ul className="text-blue-200 text-sm space-y-1">
                <li>• This bank account is used for withdrawals and deposits</li>
                <li>• To change bank information, please contact support</li>
                <li>• All transactions will be processed to this verified account</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If KYC is not approved, show verification prompt
  const getStatusMessage = () => {
    switch (kycData?.kycStatus) {
      case 'pending':
        return {
          title: 'Verification Required',
          message: 'Please complete your KYC verification to access bank information.',
          color: 'yellow',
          icon: (
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          )
        };
      case 'submitted':
        return {
          title: 'Verification Under Review',
          message: 'Your documents are being reviewed. Bank information will be available once approved.',
          color: 'blue',
          icon: (
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )
        };
      case 'rejected':
        return {
          title: 'Verification Rejected',
          message: 'Your verification was rejected. Please resubmit your documents to access bank information.',
          color: 'red',
          icon: (
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )
        };
      default:
        return {
          title: 'Verification Required',
          message: 'Please complete your KYC verification to access bank information.',
          color: 'yellow',
          icon: (
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          )
        };
    }
  };

  const statusInfo = getStatusMessage();
  const colorClasses = {
    yellow: {
      bg: 'bg-yellow-900/20',
      border: 'border-yellow-700',
      text: 'text-yellow-300',
      icon: 'text-yellow-400',
      button: 'bg-yellow-600 hover:bg-yellow-500'
    },
    blue: {
      bg: 'bg-blue-900/20',
      border: 'border-blue-700',
      text: 'text-blue-300',
      icon: 'text-blue-400',
      button: 'bg-blue-600 hover:bg-blue-500'
    },
    red: {
      bg: 'bg-red-900/20',
      border: 'border-red-700',
      text: 'text-red-300',
      icon: 'text-red-400',
      button: 'bg-red-600 hover:bg-red-500'
    }
  };

  const colors = colorClasses[statusInfo.color as keyof typeof colorClasses];

  return (
    <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
      <h3 className="text-lg font-semibold mb-6 text-blue-300 flex items-center">
        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
        Bank Information
      </h3>

      <div className={`${colors.bg} ${colors.border} border rounded-lg p-6`}>
        <div className="text-center">
          <div className={colors.icon}>
            {statusInfo.icon}
          </div>
          <h4 className={`text-lg font-medium ${colors.text} mt-4 mb-2`}>
            {statusInfo.title}
          </h4>
          <p className={`${colors.text} mb-6`}>
            {statusInfo.message}
          </p>
          
          {kycData?.kycRejectionReason && (
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 mb-4">
              <p className="text-red-300 text-sm">
                <strong>Rejection Reason:</strong> {kycData.kycRejectionReason}
              </p>
            </div>
          )}

          {kycData?.kycStatus !== 'submitted' && (
            <button
              onClick={handleVerifyNow}
              className={`px-6 py-3 ${colors.button} text-white rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800`}
            >
              {kycData?.kycStatus === 'rejected' ? 'Resubmit Verification' : 'Start Verification'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BankInformation;

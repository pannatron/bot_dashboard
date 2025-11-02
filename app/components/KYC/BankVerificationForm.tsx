import React from 'react';
import { BankInfo, THAI_BANKS, BankData } from './types';

interface BankVerificationFormProps {
  bankInfo: BankInfo;
  setBankInfo: (bankInfo: BankInfo) => void;
  disabled?: boolean;
}

const BankVerificationForm: React.FC<BankVerificationFormProps> = ({
  bankInfo,
  setBankInfo,
  disabled = false
}) => {
  const handleInputChange = (field: keyof BankInfo, value: string) => {
    setBankInfo({
      ...bankInfo,
      [field]: value
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-gray-800 border border-gray-600 rounded-lg p-4 mb-6">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-400">
              Important Notice
            </h3>
            <div className="mt-2 text-sm text-gray-300">
              <p>Please use savings account only. Current accounts and other account types are not accepted for verification.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Bank Name */}
        <div className="md:col-span-2">
          <label htmlFor="bankName" className="block text-sm font-medium text-gray-300 mb-3">
            Bank Name *
          </label>
          
          {/* Bank Grid Selection */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
            {THAI_BANKS.map((bank) => (
              <div
                key={bank.code}
                onClick={() => !disabled && handleInputChange('bankName', bank.name)}
                className={`
                  relative p-3 border-2 rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md
                  ${bankInfo.bankName === bank.name 
                    ? 'border-blue-500 bg-gray-700 shadow-md' 
                    : 'border-gray-600 bg-gray-800 hover:border-gray-500'
                  }
                  ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
              >
                <div className="flex flex-col items-center space-y-2">
                  <img
                    src={bank.logo}
                    alt={`${bank.name} logo`}
                    className="w-12 h-12 object-contain"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                    }}
                  />
                  <span className="text-xs text-center text-gray-300 font-medium leading-tight">
                    {bank.name}
                  </span>
                </div>
                {bankInfo.bankName === bank.name && (
                  <div className="absolute top-1 right-1">
                    <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Fallback Select for accessibility */}
          <select
            id="bankName"
            value={bankInfo.bankName}
            onChange={(e) => handleInputChange('bankName', e.target.value)}
            disabled={disabled}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed sr-only"
            required
          >
            <option value="">Select your bank</option>
            {THAI_BANKS.map((bank) => (
              <option key={bank.code} value={bank.name}>
                {bank.name}
              </option>
            ))}
          </select>
        </div>

        {/* Branch Name */}
        <div>
          <label htmlFor="branchName" className="block text-sm font-medium text-gray-300 mb-2">
            Branch Name *
          </label>
          <input
            type="text"
            id="branchName"
            value={bankInfo.branchName}
            onChange={(e) => handleInputChange('branchName', e.target.value)}
            disabled={disabled}
            placeholder="Enter branch name"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            required
          />
        </div>

        {/* Account Name */}
        <div>
          <label htmlFor="accountName" className="block text-sm font-medium text-gray-300 mb-2">
            Account Name *
          </label>
          <input
            type="text"
            id="accountName"
            value={bankInfo.accountName}
            onChange={(e) => handleInputChange('accountName', e.target.value)}
            disabled={disabled}
            placeholder="Enter account holder name"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            required
          />
        </div>

        {/* Account Number */}
        <div>
          <label htmlFor="accountNumber" className="block text-sm font-medium text-gray-300 mb-2">
            Account Number *
          </label>
          <input
            type="text"
            id="accountNumber"
            value={bankInfo.accountNumber}
            onChange={(e) => handleInputChange('accountNumber', e.target.value)}
            disabled={disabled}
            placeholder="Enter account number"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            required
          />
        </div>
      </div>
    </div>
  );
};

export default BankVerificationForm;

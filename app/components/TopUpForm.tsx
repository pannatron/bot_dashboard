'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface TopUpFormProps {
  userBankInfo?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchName: string;
  };
  onSuccess?: () => void;
}

const TopUpForm: React.FC<TopUpFormProps> = ({ userBankInfo, onSuccess }) => {
  const router = useRouter();
  const [formData, setFormData] = useState({
    amount: '',
    transferDate: '',
    slipFile: null as File | null
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        setMessage({ type: 'error', text: 'Please upload image files only (JPG, PNG, WEBP)' });
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setMessage({ type: 'error', text: 'File size must not exceed 5MB' });
        return;
      }

      setFormData(prev => ({
        ...prev,
        slipFile: file
      }));

      // Create preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setMessage({ type: '', text: '' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      // Validate form
      if (!formData.amount || !formData.transferDate || !formData.slipFile) {
        throw new Error('Please fill in all required fields');
      }

      const amount = parseFloat(formData.amount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Please enter a valid amount');
      }

      if (amount < 100) {
        throw new Error('Minimum amount is 100 THB');
      }

      // Create FormData for file upload
      const submitData = new FormData();
      submitData.append('amount', formData.amount);
      submitData.append('transferDate', formData.transferDate);
      submitData.append('slip', formData.slipFile);

      console.log('Submitting topup request...', {
        amount: formData.amount,
        transferDate: formData.transferDate,
        fileName: formData.slipFile.name,
        fileSize: formData.slipFile.size
      });

      const response = await fetch('/api/user/topup', {
        method: 'POST',
        body: submitData
      });

      console.log('Response status:', response.status);
      
      let data;
      try {
        data = await response.json();
        console.log('Response data:', data);
      } catch (parseError) {
        console.error('Failed to parse response JSON:', parseError);
        throw new Error('Server returned invalid response');
      }

      if (!response.ok) {
        console.error('Request failed:', { status: response.status, data });
        throw new Error(data.error || `Server error (${response.status})`);
      }

      console.log('Topup request successful:', data);
      setMessage({ 
        type: 'success', 
        text: 'Top up request submitted successfully. Waiting for admin verification.' 
      });

      // Reset form
      setFormData({
        amount: '',
        transferDate: '',
        slipFile: null
      });
      setPreviewUrl(null);

      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }

      // Redirect to history tab after 2 seconds if no onSuccess callback
      if (!onSuccess) {
        setTimeout(() => {
          router.push('/settings?tab=history&subtab=deposit-withdraw');
        }, 2000);
      }

    } catch (error: any) {
      console.error('Topup submission error:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'An unexpected error occurred. Please try again.' 
      });
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFormData(prev => ({
      ...prev,
      slipFile: null
    }));
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment Channels Section */}
      <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
          Payment Channels
        </h3>
        
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left side - Image and Bank Details */}
          <div className="flex-1 space-y-4">
            <div className="flex-shrink-0">
              <img 
                src="/copany_bank.jpg" 
                alt="Payment Channels" 
                className="max-w-md h-auto rounded-lg shadow-md border border-gray-600"
              />
            </div>
            
            <div className="text-center lg:text-left">
              <p className="text-blue-200 text-sm mb-2">
                Please transfer money according to the channels shown in the image and attach the transfer slip in the form.
              </p>
              <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-3">
                <p className="text-yellow-300 text-xs">
                  <strong>Note:</strong> Please verify the transfer information is correct before making the transfer.
                </p>
              </div>
            </div>

            {/* Bank Details */}
            <div className="bg-gray-700/50 border border-gray-600 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z"/>
                    <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd"/>
                  </svg>
                </div>
                <h4 className="text-green-300 font-semibold">Kasikorn Bank (ธนาคารกสิกรไทย)</h4>
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-300">Account Number:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-white font-mono" id="account-number">043-178700-8</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText('043-178700-8');
                        // Show a brief success message
                        const btn = document.getElementById('copy-btn');
                        if (btn) {
                          const originalText = btn.innerHTML;
                          btn.innerHTML = '<svg class="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path></svg>';
                          setTimeout(() => {
                            btn.innerHTML = originalText;
                          }, 2000);
                        }
                      }}
                      id="copy-btn"
                      className="p-1 text-gray-400 hover:text-white transition-colors"
                      title="Copy account number"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-gray-300">Account Name:</span>
                  <span className="text-white">นายปัณณธร บงกชอำพน</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right side - Compact Top Up Form */}
          <div className="flex-1 lg:max-w-md">
            <div className="bg-gray-700/50 border border-gray-600 rounded-lg p-4">
              <h4 className="text-green-300 font-medium mb-4 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.467-.22-2.121-.659-1.172-.879-1.172-2.303 0-3.182C10.464 7.69 11.232 7.5 12 7.5c.768 0 1.536.22 2.121.659l.879-.659" />
                </svg>
                Top Up Form
              </h4>

              {message.text && (
                <div 
                  className={`mb-4 p-3 rounded-lg text-sm ${
                    message.type === 'error' 
                      ? 'bg-red-900/20 text-red-300 border border-red-800' 
                      : 'bg-green-900/20 text-green-300 border border-green-800'
                  }`}
                >
                  {message.text}
                </div>
              )}

              {/* User Bank Information Display */}
              {userBankInfo && (
                <div className="mb-4 bg-blue-900/20 border border-blue-700 rounded-lg p-3">
                  <h5 className="text-blue-300 font-medium mb-2 flex items-center text-sm">
                    <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Your Account Information
                  </h5>
                  <div className="space-y-1 text-xs">
                    <div>
                      <span className="text-gray-400">Bank:</span>
                      <span className="text-blue-200 ml-2">{userBankInfo.bankName}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Branch:</span>
                      <span className="text-blue-200 ml-2">{userBankInfo.branchName}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Account Name:</span>
                      <span className="text-blue-200 ml-2">{userBankInfo.accountName}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Account Number:</span>
                      <span className="text-blue-200 ml-2 font-mono">
                        {userBankInfo.accountNumber?.replace(/(.{3})/g, '$1-').slice(0, -1)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Amount */}
                <div>
                  <label htmlFor="amount" className="block text-xs font-medium text-gray-300 mb-1">
                    Amount (THB) *
                  </label>
                  <input
                    type="number"
                    id="amount"
                    name="amount"
                    value={formData.amount}
                    onChange={handleInputChange}
                    min="100"
                    step="1"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="Min 100 THB"
                    required
                  />
                </div>

                {/* Transfer Date */}
                <div>
                  <label htmlFor="transferDate" className="block text-xs font-medium text-gray-300 mb-1">
                    Transfer Date *
                  </label>
                  <input
                    type="datetime-local"
                    id="transferDate"
                    name="transferDate"
                    value={formData.transferDate}
                    onChange={handleInputChange}
                    max={new Date().toISOString().slice(0, 16)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                </div>

                {/* Slip Upload */}
                <div>
                  <label htmlFor="slip" className="block text-xs font-medium text-gray-300 mb-1">
                    Transfer Slip *
                  </label>
                  
                  {!formData.slipFile ? (
                    <div className="border-2 border-dashed border-gray-600 rounded-lg p-3 text-center hover:border-green-500 transition-colors">
                      <input
                        type="file"
                        id="slip"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <label htmlFor="slip" className="cursor-pointer">
                        <svg className="w-6 h-6 text-gray-400 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <p className="text-gray-300 text-xs mb-1">Click to select slip</p>
                        <p className="text-xs text-gray-400">JPG, PNG, WEBP (max 5MB)</p>
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2 bg-gray-700 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="text-white text-xs">{formData.slipFile.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={removeFile}
                          className="text-red-400 hover:text-red-300 transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                      
                      {previewUrl && (
                        <div className="mt-2">
                          <img 
                            src={previewUrl} 
                            alt="Slip preview" 
                            className="max-w-full h-24 object-contain mx-auto rounded-lg border border-gray-600"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading || !formData.amount || !formData.transferDate || !formData.slipFile}
                  className="w-full px-4 py-2 text-sm rounded-lg bg-gradient-to-r from-green-600 to-green-500 text-white font-medium hover:from-green-500 hover:to-green-400 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white mr-2"></div>
                      Submitting...
                    </div>
                  ) : (
                    'Submit Top Up Request'
                  )}
                </button>
              </form>

              {/* Compact Instructions */}
              <div className="mt-4 bg-yellow-900/20 border border-yellow-700 rounded-lg p-3">
                <h5 className="text-yellow-300 font-medium mb-2 flex items-center text-sm">
                  <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  Instructions
                </h5>
                <ul className="text-yellow-200 text-xs space-y-1">
                  <li>• Transfer to the account above</li>
                  <li>• Attach clear transfer slip</li>
                  <li>• Wait for admin verification (1-24 hours)</li>
                  <li>• Complete KYC verification first if needed</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopUpForm;

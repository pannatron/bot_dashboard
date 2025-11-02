import { useState, useEffect } from 'react';
import { KYCData, Message, KYCHookReturn, BankInfo } from './types';

export const useKYC = (): KYCHookReturn => {
  const [kycData, setKycData] = useState<KYCData>({ kycStatus: 'pending', kycStep: 1 });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<Message>({ type: '', text: '' });
  const [selectedIdentityFile, setSelectedIdentityFile] = useState<File | null>(null);
  const [selectedBankFile, setSelectedBankFile] = useState<File | null>(null);
  const [bankInfo, setBankInfo] = useState<BankInfo>({
    bankName: '',
    branchName: '',
    accountName: '',
    accountNumber: ''
  });
  const [currentStep, setCurrentStep] = useState(1);

  useEffect(() => {
    fetchKYCStatus();
  }, []);

  useEffect(() => {
    // Update current step based on KYC data
    if (kycData.kycStep) {
      setCurrentStep(kycData.kycStep);
    }
    
    // Pre-fill bank info if available
    if (kycData.bankName || kycData.branchName || kycData.accountName || kycData.accountNumber) {
      setBankInfo({
        bankName: kycData.bankName || '',
        branchName: kycData.branchName || '',
        accountName: kycData.accountName || '',
        accountNumber: kycData.accountNumber || ''
      });
    }
  }, [kycData]);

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
      setLoading(false);
    }
  };

  const handleFileSelect = (file: File, documentType: 'identity' | 'bank') => {
    if (documentType === 'identity') {
      setSelectedIdentityFile(file);
    } else {
      setSelectedBankFile(file);
    }
    setMessage({ type: '', text: '' });
  };

  const handleSubmitIdentityDocument = async () => {
    if (!selectedIdentityFile) {
      setMessage({ type: 'error', text: 'Please select an identity document' });
      return;
    }

    setUploading(true);
    setMessage({ type: '', text: '' });

    try {
      const formData = new FormData();
      formData.append('document', selectedIdentityFile);
      formData.append('documentType', 'identity');
      formData.append('step', '1');

      const response = await fetch('/api/user/kyc', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to submit identity document');
      }

      setMessage({ 
        type: 'success', 
        text: 'Identity document submitted successfully! Please proceed to bank verification.' 
      });
      
      setSelectedIdentityFile(null);
      await fetchKYCStatus();
      
      // Auto advance to step 2
      setTimeout(() => {
        setCurrentStep(2);
        setMessage({ type: '', text: '' });
      }, 2000);
      
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitBankVerification = async () => {
    // Validate bank info
    if (!bankInfo.bankName || !bankInfo.branchName || !bankInfo.accountName || !bankInfo.accountNumber) {
      setMessage({ type: 'error', text: 'Please fill in all bank information fields' });
      return;
    }

    if (!selectedBankFile) {
      setMessage({ type: 'error', text: 'Please select a bank document' });
      return;
    }

    setUploading(true);
    setMessage({ type: '', text: '' });

    try {
      const formData = new FormData();
      formData.append('document', selectedBankFile);
      formData.append('documentType', 'bank');
      formData.append('step', '2');
      formData.append('bankName', bankInfo.bankName);
      formData.append('branchName', bankInfo.branchName);
      formData.append('accountName', bankInfo.accountName);
      formData.append('accountNumber', bankInfo.accountNumber);

      const response = await fetch('/api/user/kyc', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to submit bank verification');
      }

      setMessage({ 
        type: 'success', 
        text: 'Bank verification submitted successfully! Your KYC is now under review.' 
      });
      
      setSelectedBankFile(null);
      await fetchKYCStatus();
      
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setUploading(false);
    }
  };

  // New function to submit both documents together
  const handleSubmitAllDocuments = async () => {
    // Validate all required fields
    if (!selectedIdentityFile) {
      setMessage({ type: 'error', text: 'Please select an identity document' });
      return;
    }

    if (!selectedBankFile) {
      setMessage({ type: 'error', text: 'Please select a bank document' });
      return;
    }

    if (!bankInfo.bankName || !bankInfo.branchName || !bankInfo.accountName || !bankInfo.accountNumber) {
      setMessage({ type: 'error', text: 'Please fill in all bank information fields' });
      return;
    }

    setUploading(true);
    setMessage({ type: '', text: '' });

    try {
      const formData = new FormData();
      formData.append('identityDocument', selectedIdentityFile);
      formData.append('bankDocument', selectedBankFile);
      formData.append('documentType', 'both');
      formData.append('step', '1');
      formData.append('bankName', bankInfo.bankName);
      formData.append('branchName', bankInfo.branchName);
      formData.append('accountName', bankInfo.accountName);
      formData.append('accountNumber', bankInfo.accountNumber);

      const response = await fetch('/api/user/kyc', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to submit KYC documents');
      }

      setMessage({ 
        type: 'success', 
        text: 'All documents submitted successfully! Your KYC is now under review.' 
      });
      
      setSelectedIdentityFile(null);
      setSelectedBankFile(null);
      await fetchKYCStatus();
      
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setUploading(false);
    }
  };

  const handleNextStep = () => {
    if (currentStep < 2) {
      setCurrentStep(currentStep + 1);
      setMessage({ type: '', text: '' });
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setMessage({ type: '', text: '' });
    }
  };

  return {
    kycData,
    loading,
    uploading,
    message,
    selectedIdentityFile,
    selectedBankFile,
    bankInfo,
    currentStep,
    setSelectedIdentityFile,
    setSelectedBankFile,
    setBankInfo,
    setMessage,
    handleFileSelect,
    handleSubmitIdentityDocument,
    handleSubmitBankVerification,
    handleSubmitAllDocuments,
    handleNextStep,
    handlePreviousStep,
    fetchKYCStatus,
  };
};

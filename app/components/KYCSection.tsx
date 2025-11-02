'use client';

import {
  KYCHeader,
  LoadingState,
  MessageDisplay,
  StatusOverview,
  DocumentUpload,
  SubmitButton,
  StatusMessages,
  ApprovedDocuments,
  BankVerificationForm,
  StepIndicator,
  useKYC
} from './KYC';

const KYCSection = () => {
  const {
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
    handleFileSelect,
    handleSubmitIdentityDocument,
    handleSubmitBankVerification,
    handleSubmitAllDocuments,
    handleNextStep,
    handlePreviousStep,
  } = useKYC();

  if (loading) {
    return <LoadingState />;
  }

  // Show completed status if approved
  if (kycData.kycStatus === 'approved') {
    return (
      <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
        <KYCHeader>KYC Verification</KYCHeader>
        <StatusOverview kycData={kycData} />
        <ApprovedDocuments kycData={kycData} />
        <StatusMessages kycData={kycData} />
      </div>
    );
  }

  // Show submitted status if under review
  if (kycData.kycStatus === 'submitted') {
    return (
      <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
        <KYCHeader>KYC Verification</KYCHeader>
        <StatusOverview kycData={kycData} />
        <StatusMessages kycData={kycData} />
      </div>
    );
  }

  // For rejected status, allow re-submission based on what's missing
  const isRejected = kycData.kycStatus === 'rejected';
  const needsIdentityResubmission = isRejected && !kycData.kycDocumentUrl;
  const needsBankResubmission = isRejected && !kycData.kycBankDocumentUrl;

  // Show form for pending status or rejected status
  const shouldShowForm = kycData.kycStatus === 'pending' || isRejected;

  return (
    <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
      <KYCHeader>KYC Verification</KYCHeader>
      
      <MessageDisplay message={message} />

      <div className="space-y-6">
        <StatusOverview kycData={kycData} />

        {/* Step Indicator */}
        {!isRejected && (
          <StepIndicator currentStep={currentStep} totalSteps={2} />
        )}

        {/* Step 1: Complete KYC Verification */}
        {shouldShowForm && (
          <div className="space-y-6">
            <div className="border-b border-gray-600 pb-4">
              <h3 className="text-lg font-semibold text-white mb-2">
                {isRejected ? 'Re-submit KYC Documents' : 'Step 1: Complete KYC Verification'}
              </h3>
              <p className="text-gray-300 text-sm">
                Please upload both identity and bank documents, and fill in your bank information. All documents will be submitted together.
              </p>
            </div>

            {/* Identity Document Section */}
            <DocumentUpload
              title="Identity Document"
              description="Upload a clear photo of your government-issued ID (passport, driver's license, or national ID card). Accepted formats: JPEG, PNG, PDF. Maximum size: 5MB."
              documentType="identity"
              selectedFile={selectedIdentityFile}
              currentDocumentUrl={kycData.kycDocumentUrl}
              uploading={uploading}
              onFileSelect={handleFileSelect}
              onFileRemove={() => setSelectedIdentityFile(null)}
              buttonColor="bg-blue-600"
              iconColor="text-blue-400"
            />

            {/* Bank Information Section */}
            <div className="border-t border-gray-700 pt-6">
              <h4 className="text-md font-medium text-gray-200 mb-3">
                Bank Information
                <span className="text-red-400 ml-1">*</span>
              </h4>
              <BankVerificationForm
                bankInfo={bankInfo}
                setBankInfo={setBankInfo}
                disabled={uploading}
              />
            </div>

            {/* Bank Document Section */}
            <DocumentUpload
              title="Bank Document"
              description="Upload a bank statement or bank book showing your name and account details. Accepted formats: JPEG, PNG, PDF. Maximum size: 5MB."
              documentType="bank"
              selectedFile={selectedBankFile}
              currentDocumentUrl={kycData.kycBankDocumentUrl}
              uploading={uploading}
              onFileSelect={handleFileSelect}
              onFileRemove={() => setSelectedBankFile(null)}
              buttonColor="bg-green-600"
              iconColor="text-green-400"
            />

            {/* Progress Indicator */}
            <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-600">
              <h5 className="text-sm font-medium text-gray-200 mb-2">Upload Progress</h5>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">Identity Document</span>
                  <span className={`text-xs px-2 py-1 rounded ${selectedIdentityFile ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'}`}>
                    {selectedIdentityFile ? 'Ready' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">Bank Information</span>
                  <span className={`text-xs px-2 py-1 rounded ${
                    bankInfo.bankName && bankInfo.branchName && bankInfo.accountName && bankInfo.accountNumber 
                      ? 'bg-green-600 text-white' 
                      : 'bg-gray-600 text-gray-300'
                  }`}>
                    {bankInfo.bankName && bankInfo.branchName && bankInfo.accountName && bankInfo.accountNumber ? 'Ready' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">Bank Document</span>
                  <span className={`text-xs px-2 py-1 rounded ${selectedBankFile ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'}`}>
                    {selectedBankFile ? 'Ready' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <SubmitButton
                canSubmit={
                  !!selectedIdentityFile &&
                  !!selectedBankFile &&
                  !!bankInfo.bankName &&
                  !!bankInfo.branchName &&
                  !!bankInfo.accountName &&
                  !!bankInfo.accountNumber
                }
                uploading={uploading}
                onSubmit={handleSubmitAllDocuments}
                buttonText={isRejected ? 'Re-submit All Documents' : 'Submit All Documents'}
              />
            </div>
          </div>
        )}

        {/* Status Messages */}
        <StatusMessages kycData={kycData} />
      </div>
    </div>
  );
};

export default KYCSection;

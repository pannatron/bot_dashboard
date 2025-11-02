import { KYCData } from './types';

interface StatusMessagesProps {
  kycData: KYCData;
}

const StatusMessages = ({ kycData }: StatusMessagesProps) => {
  if (kycData.kycStatus === 'submitted') {
    return (
      <div className="bg-yellow-900/20 p-4 rounded-lg border border-yellow-700">
        <p className="text-yellow-300 text-sm">
          Your KYC documents are currently under review. We will notify you once the review is complete.
        </p>
      </div>
    );
  }

  if (kycData.kycStatus === 'approved') {
    return (
      <div className="bg-green-900/20 p-4 rounded-lg border border-green-700">
        <p className="text-green-300 text-sm">
          Your identity has been successfully verified. You now have full access to all platform features.
        </p>
      </div>
    );
  }

  return null;
};

export default StatusMessages;

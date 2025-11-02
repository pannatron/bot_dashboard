import { format } from 'date-fns';
import { KYCData } from './types';
import { getStatusColor, getStatusText } from './utils';

interface StatusOverviewProps {
  kycData: KYCData;
}

const StatusOverview = ({ kycData }: StatusOverviewProps) => {
  return (
    <div className="space-y-6">
      {/* Status Overview */}
      <div>
        <p className="text-sm font-medium text-gray-300 mb-1">Verification Status</p>
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(kycData.kycStatus)}`}>
          {getStatusText(kycData.kycStatus)}
        </span>
      </div>

      {/* Submission and Review Dates */}
      {kycData.kycSubmittedAt && (
        <div>
          <p className="text-sm font-medium text-gray-300 mb-1">Submitted On</p>
          <p className="text-white">
            {format(new Date(kycData.kycSubmittedAt), 'MMMM d, yyyy HH:mm')}
          </p>
        </div>
      )}

      {kycData.kycReviewedAt && (
        <div>
          <p className="text-sm font-medium text-gray-300 mb-1">Reviewed On</p>
          <p className="text-white">
            {format(new Date(kycData.kycReviewedAt), 'MMMM d, yyyy HH:mm')}
          </p>
        </div>
      )}

      {/* Rejection Reason */}
      {kycData.kycRejectionReason && (
        <div>
          <p className="text-sm font-medium text-gray-300 mb-1">Rejection Reason</p>
          <p className="text-red-300 bg-red-900/20 p-3 rounded-lg border border-red-800">
            {kycData.kycRejectionReason}
          </p>
        </div>
      )}
    </div>
  );
};

export default StatusOverview;

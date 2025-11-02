import { KYCData } from './types';

interface ApprovedDocumentsProps {
  kycData: KYCData;
}

const ApprovedDocuments = ({ kycData }: ApprovedDocumentsProps) => {
  if (kycData.kycStatus !== 'approved') {
    return null;
  }

  return (
    <div className="space-y-4">
      {kycData.kycDocumentUrl && (
        <div>
          <p className="text-sm font-medium text-gray-300 mb-1">Identity Document</p>
          <a
            href={kycData.kycDocumentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center px-3 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-500 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 616 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            View Identity Document
          </a>
        </div>
      )}

      {kycData.kycBankDocumentUrl && (
        <div>
          <p className="text-sm font-medium text-gray-300 mb-1">Bank Document</p>
          <a
            href={kycData.kycBankDocumentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center px-3 py-2 rounded-lg bg-green-600 text-white text-sm hover:bg-green-500 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 616 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            View Bank Document
          </a>
        </div>
      )}
    </div>
  );
};

export default ApprovedDocuments;

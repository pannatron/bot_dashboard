export const getStatusColor = (status: string) => {
  switch (status) {
    case 'approved':
      return 'bg-green-900/30 text-green-300 border border-green-700';
    case 'rejected':
      return 'bg-red-900/30 text-red-300 border border-red-700';
    case 'submitted':
      return 'bg-yellow-900/30 text-yellow-300 border border-yellow-700';
    default:
      return 'bg-gray-700/30 text-gray-300 border border-gray-600';
  }
};

export const getStatusText = (status: string) => {
  switch (status) {
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'submitted':
      return 'Under Review';
    default:
      return 'Not Submitted';
  }
};

export const formatFileSize = (bytes: number): string => {
  return (bytes / 1024 / 1024).toFixed(2);
};

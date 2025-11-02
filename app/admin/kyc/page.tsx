'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

interface KYCUser {
  _id: string;
  username: string;
  email: string;
  kycStatus: 'pending' | 'submitted' | 'approved' | 'rejected';
  kycDocumentUrl?: string;
  kycBankDocumentUrl?: string;
  kycSubmittedAt?: string;
  kycReviewedAt?: string;
  kycReviewedBy?: string;
  kycRejectionReason?: string;
  bankName?: string;
  branchName?: string;
  accountName?: string;
  accountNumber?: string;
  kycStep?: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const AdminKYCPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<KYCUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState<KYCUser | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (status === 'loading') return;
    
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
      return;
    }

    fetchKYCSubmissions();
  }, [status, pagination.page, statusFilter]);

  const fetchKYCSubmissions = async () => {
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        status: statusFilter,
      });

      const response = await fetch(`/api/admin/kyc?${params}`);
      
      if (!response.ok) {
        if (response.status === 403) {
          router.push('/');
          return;
        }
        throw new Error('Failed to fetch KYC submissions');
      }

      const data = await response.json();
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (error) {
      console.error('Error fetching KYC submissions:', error);
      setMessage({ type: 'error', text: 'Failed to load KYC submissions' });
    } finally {
      setLoading(false);
    }
  };

  const handleReviewKYC = async (userId: string, action: 'approve' | 'reject') => {
    if (action === 'reject' && !rejectionReason.trim()) {
      setMessage({ type: 'error', text: 'Please provide a rejection reason' });
      return;
    }

    setActionLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await fetch(`/api/admin/kyc/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          rejectionReason: action === 'reject' ? rejectionReason : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Failed to ${action} KYC`);
      }

      setMessage({ 
        type: 'success', 
        text: `KYC ${action === 'approve' ? 'approved' : 'rejected'} successfully` 
      });
      
      setShowModal(false);
      setSelectedUser(null);
      setRejectionReason('');
      await fetchKYCSubmissions();
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setActionLoading(false);
    }
  };

  const openModal = (user: KYCUser) => {
    setSelectedUser(user);
    setShowModal(true);
    setRejectionReason('');
    setMessage({ type: '', text: '' });
  };

  const getStatusColor = (status: string) => {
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

  const getStatusText = (status: string) => {
    switch (status) {
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      case 'submitted':
        return 'Pending Review';
      default:
        return 'Not Submitted';
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-700 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-800 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-blue-400">KYC Management</h1>
        
        <div className="flex items-center space-x-4">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="submitted">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {message.text && (
        <div 
          className={`mb-6 p-4 rounded-lg ${
            message.type === 'error' 
              ? 'bg-red-900/20 text-red-300 border border-red-800' 
              : 'bg-green-900/20 text-green-300 border border-green-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="bg-gray-800/50 rounded-xl shadow-lg border border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Bank Information
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Submitted
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Reviewed
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {users.map((user) => (
                <tr key={user._id} className="hover:bg-gray-700/30">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-white">{user.username}</div>
                      <div className="text-sm text-gray-400">{user.email}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(user.kycStatus)}`}>
                      {getStatusText(user.kycStatus)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    {user.bankName || user.branchName || user.accountName || user.accountNumber ? (
                      <div className="space-y-1">
                        {user.bankName && (
                          <div className="text-xs">
                            <span className="text-gray-400">Bank:</span> {user.bankName}
                          </div>
                        )}
                        {user.branchName && (
                          <div className="text-xs">
                            <span className="text-gray-400">Branch:</span> {user.branchName}
                          </div>
                        )}
                        {user.accountName && (
                          <div className="text-xs">
                            <span className="text-gray-400">Name:</span> {user.accountName}
                          </div>
                        )}
                        {user.accountNumber && (
                          <div className="text-xs">
                            <span className="text-gray-400">Account:</span> {user.accountNumber}
                          </div>
                        )}
                        {user.kycStep && (
                          <div className="text-xs">
                            <span className="text-gray-400">Step:</span> {user.kycStep}/2
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-500">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {user.kycSubmittedAt 
                      ? format(new Date(user.kycSubmittedAt), 'MMM d, yyyy HH:mm')
                      : '-'
                    }
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {user.kycReviewedAt 
                      ? (
                        <div>
                          <div>{format(new Date(user.kycReviewedAt), 'MMM d, yyyy HH:mm')}</div>
                          {user.kycReviewedBy && (
                            <div className="text-xs text-gray-400">by {user.kycReviewedBy}</div>
                          )}
                        </div>
                      )
                      : '-'
                    }
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-col space-y-1">
                      <div className="flex space-x-2">
                        {user.kycDocumentUrl && (
                          <a
                            href={user.kycDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 text-xs"
                          >
                            Identity Doc
                          </a>
                        )}
                        {user.kycBankDocumentUrl && (
                          <a
                            href={user.kycBankDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-green-400 hover:text-green-300 text-xs"
                          >
                            Bank Doc
                          </a>
                        )}
                      </div>
                      {user.kycStatus === 'submitted' && (
                        <button
                          onClick={() => openModal(user)}
                          className="text-yellow-400 hover:text-yellow-300 text-xs text-left"
                        >
                          Review
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {users.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            No KYC submissions found
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex justify-center mt-6">
          <div className="flex space-x-2">
            <button
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
              disabled={pagination.page === 1}
              className="px-3 py-2 rounded-lg bg-gray-700 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-600"
            >
              Previous
            </button>
            
            <span className="px-3 py-2 text-gray-300">
              Page {pagination.page} of {pagination.pages}
            </span>
            
            <button
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
              disabled={pagination.page === pagination.pages}
              className="px-3 py-2 rounded-lg bg-gray-700 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-600"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {showModal && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">
              Review KYC for {selectedUser.username}
            </h3>
            
            {/* Bank Information */}
            {(selectedUser.bankName || selectedUser.branchName || selectedUser.accountName || selectedUser.accountNumber) && (
              <div className="mb-4 p-3 bg-gray-700/50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-300 mb-2">Bank Information</h4>
                <div className="space-y-1 text-sm">
                  {selectedUser.bankName && (
                    <div><span className="text-gray-400">Bank:</span> <span className="text-white">{selectedUser.bankName}</span></div>
                  )}
                  {selectedUser.branchName && (
                    <div><span className="text-gray-400">Branch:</span> <span className="text-white">{selectedUser.branchName}</span></div>
                  )}
                  {selectedUser.accountName && (
                    <div><span className="text-gray-400">Account Name:</span> <span className="text-white">{selectedUser.accountName}</span></div>
                  )}
                  {selectedUser.accountNumber && (
                    <div><span className="text-gray-400">Account Number:</span> <span className="text-white">{selectedUser.accountNumber}</span></div>
                  )}
                  {selectedUser.kycStep && (
                    <div><span className="text-gray-400">KYC Step:</span> <span className="text-white">{selectedUser.kycStep}/2</span></div>
                  )}
                </div>
              </div>
            )}

            <div className="mb-4 space-y-2">
              {selectedUser.kycDocumentUrl && (
                <div>
                  <a
                    href={selectedUser.kycDocumentUrl}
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
              {selectedUser.kycBankDocumentUrl && (
                <div>
                  <a
                    href={selectedUser.kycBankDocumentUrl}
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

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Rejection Reason (if rejecting)
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                placeholder="Enter reason for rejection..."
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => handleReviewKYC(selectedUser._id, 'approve')}
                disabled={actionLoading}
                className="flex-1 px-4 py-2 rounded-lg bg-green-600 text-white font-medium hover:bg-green-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Processing...' : 'Approve'}
              </button>
              
              <button
                onClick={() => handleReviewKYC(selectedUser._id, 'reject')}
                disabled={actionLoading}
                className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Processing...' : 'Reject'}
              </button>
              
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedUser(null);
                  setRejectionReason('');
                }}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-gray-600 text-white font-medium hover:bg-gray-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminKYCPage;

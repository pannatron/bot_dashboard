'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

interface TopupRequest {
  _id: string;
  userId: string;
  userEmail: string;
  userName: string;
  userBankInfo: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchName: string;
  };
  amount: number;
  transferDate: string;
  slipFileName: string;
  slipPath: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  adminNotes?: string;
  processedBy?: string;
  processedAt?: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export default function AdminTopupPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [requests, setRequests] = useState<TopupRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [selectedRequest, setSelectedRequest] = useState<TopupRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (status === 'loading') return;
    
    if (!session?.user?.email) {
      router.push('/auth/signin');
      return;
    }

    // Check if user is admin
    if (!session.user?.isAdmin) {
      router.push('/');
      return;
    }

    fetchTopupRequests();
  }, [session, status, router, pagination.page, filter]);

  const fetchTopupRequests = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        status: filter,
      });

      const response = await fetch(`/api/admin/topup?${params}`);
      
      if (!response.ok) {
        if (response.status === 403) {
          router.push('/');
          return;
        }
        throw new Error('Failed to fetch topup requests');
      }

      const data = await response.json();
      
      if (data.success) {
        setRequests(data.requests);
        // Use pagination from API response
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to fetch topup requests' });
      }
    } catch (error) {
      console.error('Error fetching topup requests:', error);
      setMessage({ type: 'error', text: 'Failed to fetch topup requests' });
    } finally {
      setLoading(false);
    }
  };

  const handleProcessRequest = async (requestId: string, action: 'approve' | 'reject') => {
    if (action === 'reject' && !adminNotes.trim()) {
      setMessage({ type: 'error', text: 'Please provide a rejection reason' });
      return;
    }

    setProcessing(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await fetch('/api/admin/topup/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requestId,
          action,
          adminNotes,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setMessage({ 
          type: 'success', 
          text: `Request ${action === 'approve' ? 'approved' : 'rejected'} successfully` 
        });
        
        setShowModal(false);
        setSelectedRequest(null);
        setAdminNotes('');
        await fetchTopupRequests();
      } else {
        setMessage({ type: 'error', text: data.error || `Failed to ${action} request` });
      }
    } catch (error) {
      console.error(`Error ${action}ing request:`, error);
      setMessage({ type: 'error', text: `Failed to ${action} request` });
    } finally {
      setProcessing(false);
    }
  };

  const openModal = (request: TopupRequest) => {
    setSelectedRequest(request);
    setShowModal(true);
    setAdminNotes('');
    setMessage({ type: '', text: '' });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-900/30 text-green-300 border border-green-700';
      case 'rejected':
        return 'bg-red-900/30 text-red-300 border border-red-700';
      case 'pending':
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
      case 'pending':
        return 'Pending Review';
      default:
        return 'Unknown';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB'
    }).format(amount);
  };

  // No need for client-side filtering since API already filters
  const filteredRequests = requests;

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
        <h1 className="text-2xl font-bold text-blue-400">TopUp Management</h1>
        
        <div className="flex items-center space-x-4">
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value as any);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending Review</option>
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
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Bank Information
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Transfer Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Submitted
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {filteredRequests.map((request) => (
                <tr key={request._id} className="hover:bg-gray-700/30">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-white">{request.userName}</div>
                      <div className="text-sm text-gray-400">{request.userEmail}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-lg font-bold text-white">
                      {formatCurrency(request.amount)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(request.status)}`}>
                      {getStatusText(request.status)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    <div className="space-y-1">
                      <div className="text-xs">
                        <span className="text-gray-400">Bank:</span> {request.userBankInfo.bankName}
                      </div>
                      <div className="text-xs">
                        <span className="text-gray-400">Branch:</span> {request.userBankInfo.branchName}
                      </div>
                      <div className="text-xs">
                        <span className="text-gray-400">Name:</span> {request.userBankInfo.accountName}
                      </div>
                      <div className="text-xs">
                        <span className="text-gray-400">Account:</span> {request.userBankInfo.accountNumber}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {format(new Date(request.transferDate), 'MMM d, yyyy HH:mm')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {format(new Date(request.createdAt), 'MMM d, yyyy HH:mm')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-col space-y-1">
                      <div className="flex space-x-2">
                        <a
                          href={request.slipPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300 text-xs"
                        >
                          View Slip
                        </a>
                      </div>
                      {request.status === 'pending' && (
                        <button
                          onClick={() => openModal(request)}
                          className="text-yellow-400 hover:text-yellow-300 text-xs text-left"
                        >
                          Process
                        </button>
                      )}
                      {request.adminNotes && (
                        <div className="text-xs text-gray-400 mt-1">
                          Notes: {request.adminNotes}
                        </div>
                      )}
                      {request.processedBy && request.processedAt && (
                        <div className="text-xs text-gray-500 mt-1">
                          Processed by {request.processedBy}
                          <br />
                          {format(new Date(request.processedAt), 'MMM d, yyyy HH:mm')}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredRequests.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            No topup requests found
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

      {/* Process Request Modal */}
      {showModal && selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">
              Process TopUp Request
            </h3>
            
            {/* Request Information */}
            <div className="mb-4 p-3 bg-gray-700/50 rounded-lg">
              <h4 className="text-sm font-medium text-gray-300 mb-2">Request Details</h4>
              <div className="space-y-1 text-sm">
                <div><span className="text-gray-400">User:</span> <span className="text-white">{selectedRequest.userName}</span></div>
                <div><span className="text-gray-400">Email:</span> <span className="text-white">{selectedRequest.userEmail}</span></div>
                <div><span className="text-gray-400">Amount:</span> <span className="text-white">{formatCurrency(selectedRequest.amount)}</span></div>
                <div><span className="text-gray-400">Transfer Date:</span> <span className="text-white">{format(new Date(selectedRequest.transferDate), 'MMM d, yyyy HH:mm')}</span></div>
              </div>
            </div>

            {/* Bank Information */}
            <div className="mb-4 p-3 bg-gray-700/50 rounded-lg">
              <h4 className="text-sm font-medium text-gray-300 mb-2">Bank Information</h4>
              <div className="space-y-1 text-sm">
                <div><span className="text-gray-400">Bank:</span> <span className="text-white">{selectedRequest.userBankInfo.bankName}</span></div>
                <div><span className="text-gray-400">Branch:</span> <span className="text-white">{selectedRequest.userBankInfo.branchName}</span></div>
                <div><span className="text-gray-400">Account Name:</span> <span className="text-white">{selectedRequest.userBankInfo.accountName}</span></div>
                <div><span className="text-gray-400">Account Number:</span> <span className="text-white">{selectedRequest.userBankInfo.accountNumber}</span></div>
              </div>
            </div>

            <div className="mb-4">
              <a
                href={selectedRequest.slipPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-500 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                View Transfer Slip
              </a>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Admin Notes (required for rejection)
              </label>
              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                placeholder="Add notes about this request..."
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => handleProcessRequest(selectedRequest._id, 'approve')}
                disabled={processing}
                className="flex-1 px-4 py-2 rounded-lg bg-green-600 text-white font-medium hover:bg-green-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {processing ? 'Processing...' : 'Approve'}
              </button>
              
              <button
                onClick={() => handleProcessRequest(selectedRequest._id, 'reject')}
                disabled={processing}
                className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {processing ? 'Processing...' : 'Reject'}
              </button>
              
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedRequest(null);
                  setAdminNotes('');
                }}
                disabled={processing}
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
}

'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

interface Transaction {
  _id: string;
  type: 'deposit' | 'withdraw' | 'bid_deposit' | 'bid_refund' | 'payment' | 'payment_received' | 'auction_completed' | 'bid_loss_refund' | 'topup_request' | 'topup' | 'blindbox_purchase';
  amount: number;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  description: string;
  auction?: {
    _id: string;
    bakugan: {
      name: string;
      series: string;
      element: string;
    };
    currentPrice: number;
    status: string;
  };
  relatedAuction?: {
    _id: string;
    bakugan: {
      name: string;
      series: string;
      element: string;
    };
    currentPrice: number;
    status: string;
  };
  metadata?: {
    bidAmount?: number;
    depositPercentage?: number;
    paymentMethod?: string;
    bankAccount?: string;
    confirmationRequired?: boolean;
    transactionType?: string;
    originalDepositAmount?: number;
    blindBoxId?: string;
    slotNumber?: number;
    blindBoxTitle?: string;
  };
  createdAt: string;
  completedAt?: string;
}

interface Pagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export default function TransactionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
      return;
    }

    if (status === 'authenticated') {
      fetchTransactions();
    }
  }, [status, currentPage, filterType, filterStatus]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '20'
      });

      if (filterType) params.append('type', filterType);
      if (filterStatus) params.append('status', filterStatus);

      const response = await fetch(`/api/user/transactions?${params}`);
      const data = await response.json();

      if (response.ok) {
        setTransactions(data.transactions);
        setPagination(data.pagination);
      } else {
        setError(data.error || 'Failed to fetch transactions');
      }
    } catch (err) {
      setError('Failed to fetch transactions');
    } finally {
      setLoading(false);
    }
  };

  const getTransactionTypeLabel = (type: string, metadata?: any) => {
    // Check if this is a bid transaction stored as payment
    if (type === 'payment' && metadata?.transactionType === 'bid') {
      return 'การประมูล';
    }
    
    // Check if this is a blindbox transaction stored as payment
    if (type === 'payment' && metadata?.transactionType === 'blindbox') {
      return 'ซื้อ BlindBox';
    }
    
    const labels: Record<string, string> = {
      deposit: 'ฝากเงิน',
      withdraw: 'ถอนเงิน',
      bid_deposit: 'มัดจำการประมูล',
      bid_refund: 'คืนเงินมัดจำ',
      bid_loss_refund: 'คืนเงิน 10% (ไม่ชนะประมูล)',
      payment: 'ชำระเงิน',
      payment_received: 'รับเงิน',
      auction_completed: 'ประมูลสำเร็จ',
      topup_request: 'คำขอเติมเงิน',
      topup: 'เติมเงิน',
      blindbox_purchase: 'ซื้อ BlindBox'
    };
    return labels[type] || type;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: 'รอดำเนินการ',
      completed: 'สำเร็จ',
      failed: 'ล้มเหลว',
      cancelled: 'ยกเลิก'
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'text-yellow-600 bg-yellow-100',
      completed: 'text-green-600 bg-green-100',
      failed: 'text-red-600 bg-red-100',
      cancelled: 'text-gray-600 bg-gray-100'
    };
    return colors[status] || 'text-gray-600 bg-gray-100';
  };

  const getAmountColor = (type: string, amount: number) => {
    // If amount is positive, it's income (green)
    // If amount is negative, it's expense (red)
    if (amount > 0 || ['bid_refund', 'bid_loss_refund', 'payment_received', 'topup'].includes(type)) {
      return 'text-green-600';
    }
    return 'text-red-600';
  };

  const getAmountPrefix = (type: string, amount: number) => {
    // If amount is already negative, don't add another minus sign
    if (amount < 0) {
      return '';
    }
    // If amount is positive and it's a refund type or topup, show plus
    if (amount > 0 || ['bid_refund', 'bid_loss_refund', 'payment_received', 'topup'].includes(type)) {
      return '+';
    }
    return '-';
  };

  const formatAmount = (amount: number) => {
    return Math.abs(amount).toFixed(2);
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">กำลังโหลด...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-gray-900">ประวัติการทำธุรกรรม</h1>
          </div>

          {/* Filters */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  ประเภท
                </label>
                <select
                  value={filterType}
                  onChange={(e) => {
                    setFilterType(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                >
                  <option value="">ทั้งหมด</option>
                  <option value="deposit">ฝากเงิน</option>
                  <option value="withdraw">ถอนเงิน</option>
                  <option value="bid_deposit">มัดจำการประมูล</option>
                  <option value="bid_refund">คืนเงินมัดจำ</option>
                  <option value="bid_loss_refund">คืนเงิน 10% (ไม่ชนะประมูล)</option>
                  <option value="payment">ชำระเงิน</option>
                  <option value="payment_received">รับเงิน</option>
                  <option value="auction_completed">ประมูลสำเร็จ</option>
                  <option value="topup_request">คำขอเติมเงิน</option>
                  <option value="topup">เติมเงิน</option>
                  <option value="blindbox_purchase">ซื้อ BlindBox</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  สถานะ
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => {
                    setFilterStatus(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                >
                  <option value="">ทั้งหมด</option>
                  <option value="pending">รอดำเนินการ</option>
                  <option value="completed">สำเร็จ</option>
                  <option value="failed">ล้มเหลว</option>
                  <option value="cancelled">ยกเลิก</option>
                </select>
              </div>
            </div>
          </div>

          {error && (
            <div className="px-6 py-4 bg-red-50 border-l-4 border-red-400">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {/* Transactions List */}
          <div className="divide-y divide-gray-200">
            {transactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-gray-500">ไม่มีประวัติการทำธุรกรรม</p>
              </div>
            ) : (
              transactions.map((transaction) => (
                <div key={transaction._id} className="px-6 py-4 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div>
                          <h3 className="text-sm font-medium text-gray-900">
                            {getTransactionTypeLabel(transaction.type, transaction.metadata)}
                          </h3>
                          <p className="text-sm text-gray-500 mt-1">
                            {transaction.description}
                          </p>
                          {(transaction.auction || transaction.relatedAuction) && (
                            <p className="text-xs text-blue-600 mt-1">
                              {(transaction.auction?.bakugan?.name || transaction.relatedAuction?.bakugan?.name)} - {(transaction.auction?.bakugan?.series || transaction.relatedAuction?.bakugan?.series)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className={`text-sm font-medium ${getAmountColor(transaction.type, transaction.amount)}`}>
                          {getAmountPrefix(transaction.type, transaction.amount)}฿{formatAmount(transaction.amount)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(transaction.createdAt).toLocaleDateString('th-TH', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>

                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(transaction.status)}`}>
                        {getStatusLabel(transaction.status)}
                      </span>
                    </div>
                  </div>

                  {transaction.metadata && (
                    <div className="mt-2 text-xs text-gray-500">
                      {transaction.metadata.bidAmount && (
                        <span>ยอดประมูล: ฿{transaction.metadata.bidAmount.toFixed(2)} </span>
                      )}
                      {transaction.metadata.depositPercentage && (
                        <span>({transaction.metadata.depositPercentage}%)</span>
                      )}
                      {transaction.metadata.slotNumber && (
                        <span className="block">ช่องที่: {transaction.metadata.slotNumber}</span>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                แสดง {((pagination.currentPage - 1) * 20) + 1} - {Math.min(pagination.currentPage * 20, pagination.totalCount)} จาก {pagination.totalCount} รายการ
              </div>
              
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(currentPage - 1)}
                  disabled={!pagination.hasPrevPage}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  ก่อนหน้า
                </button>
                
                <span className="px-3 py-1 text-sm">
                  หน้า {pagination.currentPage} จาก {pagination.totalPages}
                </span>
                
                <button
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  ถัดไป
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

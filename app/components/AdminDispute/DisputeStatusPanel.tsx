'use client';

import { useState } from 'react';

interface DisputeStatusPanelProps {
  currentStatus: string;
  auctionPrice: number;
  onSetDisputeStatus: (status: string, data: any) => Promise<void>;
  loading?: boolean;
}

export default function DisputeStatusPanel({ 
  currentStatus, 
  auctionPrice, 
  onSetDisputeStatus, 
  loading 
}: DisputeStatusPanelProps) {
  const [selectedStatus, setSelectedStatus] = useState('');
  const [reason, setReason] = useState('');
  const [partialRefundAmount, setPartialRefundAmount] = useState('');
  const [processing, setProcessing] = useState(false);

  const handleSetStatus = async () => {
    if (!selectedStatus || processing) return;

    if (selectedStatus === 'reject' && !reason.trim()) {
      alert('Please provide a reason for rejecting the dispute');
      return;
    }

    if (selectedStatus === 'partial_refund') {
      const amount = parseFloat(partialRefundAmount);
      if (!amount || amount <= 0 || amount >= auctionPrice) {
        alert(`Partial refund amount must be between ฿1 and ฿${auctionPrice - 1}`);
        return;
      }
    }

    setProcessing(true);
    try {
      const data: any = { disputeStatus: selectedStatus };
      
      if (selectedStatus === 'reject') {
        data.reason = reason.trim();
      } else if (selectedStatus === 'partial_refund') {
        data.partialRefundAmount = parseFloat(partialRefundAmount);
      }

      await onSetDisputeStatus(selectedStatus, data);
      
      // Reset form
      setSelectedStatus('');
      setReason('');
      setPartialRefundAmount('');
    } catch (error) {
      console.error('Error setting dispute status:', error);
    } finally {
      setProcessing(false);
    }
  };

  const statusOptions = [
    {
      value: 'reject',
      label: '🔴 Reject Dispute',
      description: 'Release funds to seller',
      color: 'border-red-500/30 bg-red-500/10'
    },
    {
      value: 'cancel_order',
      label: '🟠 Cancel Order + Return',
      description: 'Buyer must return item for full refund',
      color: 'border-orange-500/30 bg-orange-500/10'
    },
    {
      value: 'partial_refund',
      label: '🟢 Partial Refund',
      description: 'Split amount between buyer and seller',
      color: 'border-green-500/30 bg-green-500/10'
    }
  ];

  if (currentStatus !== 'disputed') {
    return null;
  }

  return (
    <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-yellow-400">⚖️</span>
        <h3 className="text-lg font-semibold text-white">Set Dispute Status</h3>
      </div>

      <div className="space-y-4">
        {/* Status Options */}
        <div className="space-y-3">
          {statusOptions.map((option) => (
            <label
              key={option.value}
              className={`block p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                selectedStatus === option.value
                  ? `${option.color} border-opacity-100`
                  : 'border-gray-600/30 bg-gray-700/20 hover:bg-gray-700/30'
              }`}
            >
              <input
                type="radio"
                name="disputeStatus"
                value={option.value}
                checked={selectedStatus === option.value}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="sr-only"
                disabled={loading || processing}
              />
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-white">{option.label}</div>
                  <div className="text-sm text-gray-400">{option.description}</div>
                </div>
                <div className={`w-4 h-4 rounded-full border-2 ${
                  selectedStatus === option.value
                    ? 'bg-blue-500 border-blue-500'
                    : 'border-gray-500'
                }`}>
                  {selectedStatus === option.value && (
                    <div className="w-2 h-2 bg-white rounded-full m-0.5"></div>
                  )}
                </div>
              </div>
            </label>
          ))}
        </div>

        {/* Conditional Fields */}
        {selectedStatus === 'reject' && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Reason for Rejection *
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., No evidence from buyer, Seller failed to respond..."
              rows={3}
              className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all duration-200"
              disabled={loading || processing}
            />
          </div>
        )}

        {selectedStatus === 'partial_refund' && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Partial Refund Amount *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">฿</span>
              <input
                type="number"
                value={partialRefundAmount}
                onChange={(e) => setPartialRefundAmount(e.target.value)}
                placeholder="0.00"
                min="1"
                max={auctionPrice - 1}
                step="0.01"
                className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl pl-8 pr-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-green-500/50 transition-all duration-200"
                disabled={loading || processing}
              />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Auction Price: ฿{auctionPrice.toLocaleString()} • 
              Seller will receive: ฿{partialRefundAmount ? Math.max(0, auctionPrice - parseFloat(partialRefundAmount || '0')).toLocaleString() : '0'}
            </div>
          </div>
        )}

        {/* Action Button */}
        <button
          onClick={handleSetStatus}
          disabled={!selectedStatus || loading || processing}
          className="w-full bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-700 hover:to-yellow-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
        >
          {processing ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              Processing...
            </>
          ) : (
            <>
              <span>⚖️</span>
              Set Dispute Status
            </>
          )}
        </button>
      </div>
    </div>
  );
}

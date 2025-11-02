'use client';

import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';

interface StatusStep {
  key: string;
  label: string;
  icon: string;
  timestamp?: string;
  isCompleted: boolean;
  isActive: boolean;
  description?: string;
}

interface PostAuctionStatusTrackerProps {
  status: string;
  createdAt: string;
  paymentConfirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  disputeCreatedAt?: string;
  disputeResolvedAt?: string;
  trackingNumber?: string;
  className?: string;
}

const statusConfig = {
  payment_pending: 0,
  payment_confirmed: 1,
  shipped: 2,
  delivered: 3,
  completed: 3, // Same as delivered since delivered is the final step
  disputed: 3, // Disputed shows at delivered step
  cancelled: -1
};

export default function PostAuctionStatusTracker({
  status,
  createdAt,
  paymentConfirmedAt,
  shippedAt,
  deliveredAt,
  completedAt,
  disputeCreatedAt,
  disputeResolvedAt,
  trackingNumber,
  className = ''
}: PostAuctionStatusTrackerProps) {
  const currentStep = statusConfig[status as keyof typeof statusConfig] ?? 0;
  const isDisputed = status === 'disputed';
  
  const steps: StatusStep[] = [
    {
      key: 'created',
      label: 'Order Placed',
      icon: '📋',
      timestamp: createdAt,
      isCompleted: currentStep >= 0,
      isActive: currentStep === 0 && status === 'payment_pending',
      description: 'Post-auction created'
    },
    {
      key: 'payment_confirmed',
      label: 'Payment Confirmed',
      icon: '💳',
      timestamp: paymentConfirmedAt,
      isCompleted: currentStep >= 1,
      isActive: currentStep === 1,
      description: paymentConfirmedAt ? 'Payment received' : 'Waiting for payment'
    },
    {
      key: 'shipped',
      label: 'Order Shipped',
      icon: '🚚',
      timestamp: shippedAt,
      isCompleted: currentStep >= 2,
      isActive: currentStep === 2,
      description: trackingNumber ? `Tracking: ${trackingNumber}` : 'Item shipped'
    },
    {
      key: 'delivered',
      label: 'Order Received',
      icon: isDisputed ? '⚠️' : '📦',
      timestamp: deliveredAt || (isDisputed ? disputeCreatedAt : undefined),
      isCompleted: currentStep >= 3,
      isActive: currentStep === 3,
      description: isDisputed ? 'Dispute reported' : 'Order completed'
    }
  ];


  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return '';
    try {
      const date = new Date(timestamp);
      return date.toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <div className={`bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6 ${className}`}>
      <div className="flex items-center gap-2 mb-6">
        <span className="text-blue-400">📊</span>
        <h3 className="text-lg font-semibold text-white">Order Status</h3>
      </div>

      {/* Main Status Flow */}
      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-6 left-6 right-6 h-0.5 bg-gray-600/50"></div>
        <div 
          className={`absolute top-6 left-6 h-0.5 transition-all duration-1000 ease-out ${
            isDisputed 
              ? 'bg-gradient-to-r from-green-500 via-green-400 to-red-500'
              : 'bg-gradient-to-r from-green-500 to-green-400'
          }`}
          style={{ 
            width: `${Math.max(0, Math.min(100, isDisputed ? ((currentStep - 0.3) / (steps.length - 1)) * 100 : (currentStep / (steps.length - 1)) * 100))}%` 
          }}
        ></div>

        {/* Status Steps */}
        <div className="flex justify-between items-start relative">
          {steps.map((step, index) => (
            <div key={step.key} className="flex flex-col items-center flex-1">
              {/* Step Circle */}
              <div className={`
                relative w-12 h-12 rounded-full border-2 flex items-center justify-center text-lg font-medium transition-all duration-500 z-10
                ${step.isCompleted 
                  ? (step.key === 'delivered' && isDisputed 
                      ? 'bg-red-500 border-red-400 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]'
                      : 'bg-green-500 border-green-400 text-white shadow-[0_0_20px_rgba(34,197,94,0.4)]')
                  : step.isActive 
                    ? (step.key === 'delivered' && isDisputed
                        ? 'bg-red-500 border-red-400 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)] animate-pulse'
                        : 'bg-blue-500 border-blue-400 text-white shadow-[0_0_20px_rgba(59,130,246,0.4)] animate-pulse')
                    : 'bg-gray-700/50 border-gray-600 text-gray-400'
                }
              `}>
                <span className="text-sm">{step.icon}</span>
                
              </div>

              {/* Step Label */}
              <div className="mt-3 text-center min-h-[3rem] flex flex-col justify-start">
                <p className={`text-sm font-medium mb-1 ${
                  step.isCompleted || step.isActive 
                    ? (step.key === 'delivered' && isDisputed ? 'text-red-300' : 'text-white')
                    : 'text-gray-400'
                }`}>
                  {step.label}
                </p>
                
                {/* Timestamp */}
                {step.timestamp && (
                  <p className="text-xs text-gray-500">
                    {formatTimestamp(step.timestamp)}
                  </p>
                )}
                
                {/* Description */}
                {step.description && !step.timestamp && (
                  <p className="text-xs text-gray-500">
                    {step.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dispute Resolution */}
      {isDisputed && disputeResolvedAt && (
        <div className="mt-8 pt-6 border-t border-gray-700/50">
          <div className="flex items-center gap-4 bg-green-500/10 border border-green-500/30 rounded-xl p-4">
            <div className="w-12 h-12 rounded-full bg-green-500/20 border-2 border-green-400 flex items-center justify-center text-lg">
              <span className="text-sm">✅</span>
            </div>
            <div className="flex-1">
              <p className="text-green-300 font-medium">Dispute Resolved</p>
              <p className="text-xs text-green-400 mt-1">
                Resolved {formatDistanceToNow(new Date(disputeResolvedAt), { addSuffix: true, locale: enUS })}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Status Summary */}
      <div className="mt-6 pt-4 border-t border-gray-700/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-gray-400 text-sm">Current Status:</span>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${
              status === 'completed' ? 'bg-green-500/20 text-green-300 border border-green-500/30' :
              status === 'disputed' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
              status === 'cancelled' ? 'bg-gray-500/20 text-gray-300 border border-gray-500/30' :
              'bg-blue-500/20 text-blue-300 border border-blue-500/30'
            }`}>
              {status.replace('_', ' ').toUpperCase()}
            </span>
          </div>
          
          <div className="text-right">
            <p className="text-xs text-gray-500">
              {currentStep >= 0 && currentStep < steps.length ? 
                `Step ${Math.floor(currentStep) + 1} of ${steps.length}` : 
                'Processing'
              }
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

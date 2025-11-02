'use client';

import React from 'react';

interface DepositWarningPopupProps {
  isOpen: boolean;
  bidAmount: number;
  depositAmount: number;
  userBalance: number;
  onConfirm: () => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const DepositWarningPopup: React.FC<DepositWarningPopupProps> = ({
  isOpen,
  bidAmount,
  depositAmount,
  userBalance,
  onConfirm,
  onCancel,
  isSubmitting = false
}) => {
  if (!isOpen) return null;

  const hasInsufficientBalance = userBalance < depositAmount;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gradient-to-br from-gray-800/95 to-gray-900/95 rounded-xl border border-gray-700/50 shadow-2xl max-w-md w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-yellow-600/20 to-orange-600/20 border-b border-yellow-500/30 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-8 w-8 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-lg font-semibold text-yellow-300">
                Deposit Required
              </h3>
              <p className="text-sm text-yellow-200/80">
                First-time bid deposit notice
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
            <h4 className="text-blue-300 font-medium mb-2">Important Notice:</h4>
            <p className="text-gray-300 text-sm leading-relaxed">
              You will be charged <span className="font-semibold text-yellow-300">10% (฿{depositAmount.toFixed(2)})</span> as a deposit 
              which will be returned within 24 hours after the auction ends if you lose. 
              If you win, it will be deducted as part of the payment.
            </p>
          </div>

          {/* Bid Summary */}
          <div className="bg-gray-800/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Your Bid Amount:</span>
              <span className="text-white font-medium">฿{bidAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Deposit (10%):</span>
              <span className="text-yellow-300 font-medium">฿{depositAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm border-t border-gray-700 pt-2">
              <span className="text-gray-400">Your Current Balance:</span>
              <span className={`font-medium ${hasInsufficientBalance ? 'text-red-400' : 'text-green-400'}`}>
                ฿{userBalance.toFixed(2)}
              </span>
            </div>
            {!hasInsufficientBalance && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Balance After Deposit:</span>
                <span className="text-blue-300 font-medium">฿{(userBalance - depositAmount).toFixed(2)}</span>
              </div>
            )}
          </div>

          {/* Insufficient Balance Warning */}
          {hasInsufficientBalance && (
            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-red-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p className="text-red-300 text-sm font-medium">
                  Insufficient Balance
                </p>
              </div>
              <p className="text-red-200 text-xs mt-1">
                You need ฿{(depositAmount - userBalance).toFixed(2)} more to place this bid.
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="bg-gray-800/30 border-t border-gray-700/50 px-6 py-4 flex space-x-3">
          <button
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1 px-4 py-2 text-gray-300 bg-gray-700/50 hover:bg-gray-700/70 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isSubmitting || hasInsufficientBalance}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${
              hasInsufficientBalance
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white'
            }`}
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline-block" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Placing Bid...
              </>
            ) : hasInsufficientBalance ? (
              'Insufficient Balance'
            ) : (
              'Confirm & Place Bid'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DepositWarningPopup;

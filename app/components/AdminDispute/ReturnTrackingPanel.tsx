'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';

interface ReturnTrackingPanelProps {
  status: string;
  returnTrackingNumber?: string;
  returnTrackingUpdatedAt?: string;
  returnUnboxingVideoUrl?: string;
  returnConfirmedAt?: string;
  onUpdateTracking: (trackingNumber: string) => Promise<void>;
  onConfirmReturn: (videoUrl: string) => Promise<void>;
  onCompleteReturn: (decision: 'approve_return' | 'reject_return') => Promise<void>;
  loading?: boolean;
}

export default function ReturnTrackingPanel({
  status,
  returnTrackingNumber,
  returnTrackingUpdatedAt,
  returnUnboxingVideoUrl,
  returnConfirmedAt,
  onUpdateTracking,
  onConfirmReturn,
  onCompleteReturn,
  loading
}: ReturnTrackingPanelProps) {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [processing, setProcessing] = useState(false);

  const handleUpdateTracking = async () => {
    if (!trackingNumber.trim() || processing) return;

    setProcessing(true);
    try {
      await onUpdateTracking(trackingNumber.trim());
      setTrackingNumber('');
    } catch (error) {
      console.error('Error updating tracking:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (!videoUrl.trim() || processing) return;

    setProcessing(true);
    try {
      await onConfirmReturn(videoUrl.trim());
      setVideoUrl('');
    } catch (error) {
      console.error('Error confirming return:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleCompleteReturn = async (decision: 'approve_return' | 'reject_return') => {
    if (processing) return;

    const confirmMessage = decision === 'approve_return' 
      ? 'Are you sure you want to approve this return? The buyer will receive a full refund.'
      : 'Are you sure you want to reject this return? The seller will receive the payment.';

    if (!confirm(confirmMessage)) return;

    setProcessing(true);
    try {
      await onCompleteReturn(decision);
    } catch (error) {
      console.error('Error completing return:', error);
    } finally {
      setProcessing(false);
    }
  };

  if (!['awaiting_return', 'under_review'].includes(status)) {
    return null;
  }

  return (
    <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-orange-400">📦</span>
        <h3 className="text-lg font-semibold text-white">Return Management</h3>
      </div>

      <div className="space-y-4">
        {/* Current Status */}
        <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-orange-400">📋</span>
            <span className="font-medium text-orange-200">
              {status === 'awaiting_return' ? 'Awaiting Return' : 'Under Review'}
            </span>
          </div>
          <p className="text-sm text-orange-100">
            {status === 'awaiting_return' 
              ? 'Buyer needs to return the item with tracking and packing video'
              : 'Return received, reviewing unboxing video and item condition'
            }
          </p>
        </div>

        {/* Tracking Number Section */}
        {status === 'awaiting_return' && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Update Return Tracking Number
            </label>
            {returnTrackingNumber && (
              <div className="bg-gray-700/30 rounded-lg p-3 mb-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-green-400">✅</span>
                  <span className="text-sm font-medium text-white">Current Tracking:</span>
                </div>
                <p className="text-green-200 font-mono">{returnTrackingNumber}</p>
                {returnTrackingUpdatedAt && (
                  <p className="text-xs text-gray-500 mt-1">
                    Updated {formatDistanceToNow(new Date(returnTrackingUpdatedAt), { addSuffix: true, locale: enUS })}
                  </p>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Enter tracking number..."
                className="flex-1 bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50 transition-all duration-200"
                disabled={loading || processing}
              />
              <button
                onClick={handleUpdateTracking}
                disabled={!trackingNumber.trim() || loading || processing}
                className="bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white px-6 py-3 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                Update
              </button>
            </div>
          </div>
        )}

        {/* Video Confirmation Section */}
        {status === 'awaiting_return' && (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Confirm Return with Unboxing Video
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Enter unboxing video URL..."
                className="flex-1 bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50 transition-all duration-200"
                disabled={loading || processing}
              />
              <button
                onClick={handleConfirmReturn}
                disabled={!videoUrl.trim() || loading || processing}
                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-6 py-3 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                Confirm
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Upload the unboxing video to confirm item condition
            </p>
          </div>
        )}

        {/* Unboxing Video Display */}
        {returnUnboxingVideoUrl && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-blue-400">🎥</span>
              <span className="text-sm font-medium text-white">Unboxing Video</span>
              {returnConfirmedAt && (
                <span className="text-xs text-gray-500">
                  • {formatDistanceToNow(new Date(returnConfirmedAt), { addSuffix: true, locale: enUS })}
                </span>
              )}
            </div>
            <div className="bg-gray-600/30 rounded-lg overflow-hidden">
              <video
                controls
                className="w-full max-h-64 object-contain"
                preload="metadata"
                onError={(e) => {
                  console.error('Error loading unboxing video:', e);
                  const target = e.target as HTMLVideoElement;
                  const parent = target.parentElement;
                  if (parent) {
                    parent.innerHTML = `
                      <div class="w-full h-64 flex flex-col items-center justify-center bg-gray-700/50 rounded-lg">
                        <span class="text-blue-400 text-4xl mb-2">🎥</span>
                        <p class="text-gray-300 text-sm mb-2">Video could not be loaded</p>
                        <a href="${returnUnboxingVideoUrl}" target="_blank" rel="noopener noreferrer" 
                           class="text-blue-400 hover:text-blue-300 text-sm underline">
                          Open video in new tab
                        </a>
                      </div>
                    `;
                  }
                }}
              >
                <source src={returnUnboxingVideoUrl} type="video/mp4" />
                <source src={returnUnboxingVideoUrl} type="video/webm" />
                <source src={returnUnboxingVideoUrl} type="video/ogg" />
                <div className="w-full h-64 flex flex-col items-center justify-center bg-gray-700/50">
                  <span className="text-blue-400 text-4xl mb-2">🎥</span>
                  <p className="text-gray-300 text-sm mb-2">Your browser does not support the video tag</p>
                  <a 
                    href={returnUnboxingVideoUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:text-blue-300 text-sm underline"
                  >
                    Open video in new tab
                  </a>
                </div>
              </video>
            </div>
          </div>
        )}

        {/* Final Decision Buttons */}
        {status === 'under_review' && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleCompleteReturn('approve_return')}
              disabled={loading || processing}
              className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
            >
              {processing ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>✅</span>
                  Approve Return
                </>
              )}
            </button>
            <button
              onClick={() => handleCompleteReturn('reject_return')}
              disabled={loading || processing}
              className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
            >
              {processing ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>❌</span>
                  Reject Return
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

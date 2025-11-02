'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

interface PlatformSetting {
  _id: string;
  key: string;
  value: number;
  description: string;
  updatedAt: string;
  updatedBy: string;
}

export default function AdminSettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [platformFeeRate, setPlatformFeeRate] = useState<number>(0.03);
  const [feeStats, setFeeStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Check authentication and admin status
  useEffect(() => {
    if (status === 'loading') return;

    if (!session) {
      router.push('/auth/signin');
      return;
    }

    if (!session.user?.isAdmin) {
      router.push('/');
      return;
    }

    fetchSettings();
    fetchFeeStats();
  }, [session, status, router]);

  const fetchFeeStats = async () => {
    try {
      setStatsLoading(true);
      const response = await fetch('/api/admin/platform-stats');
      
      if (!response.ok) {
        throw new Error('Failed to fetch fee stats');
      }

      const data = await response.json();
      setFeeStats(data);
    } catch (error) {
      console.error('Error fetching fee stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/platform-settings');
      
      if (!response.ok) {
        throw new Error('Failed to fetch settings');
      }

      const data = await response.json();
      setSettings(data.settings || []);

      // Find platform fee rate
      const feeRateSetting = data.settings?.find((s: PlatformSetting) => s.key === 'platform_fee_rate');
      if (feeRateSetting) {
        setPlatformFeeRate(feeRateSetting.value);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      setMessage({ type: 'error', text: 'Failed to fetch platform settings' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFeeRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await fetch('/api/admin/platform-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          key: 'platform_fee_rate',
          value: platformFeeRate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update fee rate');
      }

      setMessage({ type: 'success', text: 'Platform fee rate updated successfully!' });
      await fetchSettings();
    } catch (error: any) {
      console.error('Error updating fee rate:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update fee rate' });
    } finally {
      setSaving(false);
    }
  };

  const handleFeeRateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    if (!isNaN(value) && value >= 0 && value <= 1) {
      setPlatformFeeRate(value);
    }
  };

  // Show loading while checking authentication
  if (status === 'loading' || loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Not authenticated or not admin - redirect
  if (!session || !session.user?.isAdmin) {
    return null;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-300 via-blue-500 to-blue-600 animate-gradient-x">
          Platform Settings
        </h1>
        <p className="text-gray-400 mt-2">
          Manage platform-wide settings including fee rates and other configurations
        </p>
      </div>

      {/* Platform Fee Statistics */}
      <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50 mb-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <svg className="w-6 h-6 text-green-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <h2 className="text-2xl font-bold text-green-300">Platform Fee Revenue</h2>
          </div>
          <button
            onClick={fetchFeeStats}
            disabled={statsLoading}
            className="px-3 py-1 text-sm bg-green-600/20 text-green-300 border border-green-600/30 rounded-lg hover:bg-green-600/30 transition-colors disabled:opacity-50"
          >
            {statsLoading ? '⟳' : '↻'} Refresh
          </button>
        </div>

        {statsLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-500"></div>
          </div>
        ) : feeStats ? (
          <div>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-gradient-to-br from-green-500/20 to-green-600/10 backdrop-blur-xl rounded-xl p-5 border border-green-500/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-green-300 text-sm font-medium">Total Revenue</span>
                  <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-3xl font-bold text-white">
                  ฿{feeStats.totalPlatformFees?.toLocaleString() || '0'}
                </p>
                <p className="text-green-200 text-xs mt-1">
                  {feeStats.totalFeeTransactions?.toLocaleString() || '0'} transactions
                </p>
              </div>

              <div className="bg-gradient-to-br from-blue-500/20 to-blue-600/10 backdrop-blur-xl rounded-xl p-5 border border-blue-500/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-blue-300 text-sm font-medium">This Month</span>
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-3xl font-bold text-white">
                  ฿{feeStats.thisMonthFees?.toLocaleString() || '0'}
                </p>
                <p className="text-blue-200 text-xs mt-1">
                  Current month revenue
                </p>
              </div>

              <div className="bg-gradient-to-br from-purple-500/20 to-purple-600/10 backdrop-blur-xl rounded-xl p-5 border border-purple-500/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-purple-300 text-sm font-medium">Today</span>
                  <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-3xl font-bold text-white">
                  ฿{feeStats.todayFees?.toLocaleString() || '0'}
                </p>
                <p className="text-purple-200 text-xs mt-1">
                  Today's revenue
                </p>
              </div>
            </div>

            {/* Recent Fee Transactions */}
            {feeStats.recentFeeTransactions && feeStats.recentFeeTransactions.length > 0 && (
              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-gray-300 mb-3 flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Recent Fee Transactions (Last 5)
                </h3>
                <div className="space-y-2">
                  {feeStats.recentFeeTransactions.slice(0, 5).map((transaction: any) => (
                    <div key={transaction._id} className="flex items-center justify-between py-2 border-b border-gray-700 last:border-0">
                      <div className="flex-1">
                        <p className="text-white text-sm font-medium">
                          {transaction.description || 'Platform Fee'}
                        </p>
                        <p className="text-gray-400 text-xs mt-0.5">
                          {new Date(transaction.createdAt).toLocaleString('th-TH', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-green-400 font-bold text-sm">
                          ฿{Math.abs(transaction.amount).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <svg className="w-12 h-12 text-gray-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <p className="text-gray-400">No fee statistics available</p>
          </div>
        )}
      </div>

      {message.text && (
        <div
          className={`mb-6 p-4 rounded-xl ${
            message.type === 'error'
              ? 'bg-red-500/20 border border-red-500/50 text-red-300'
              : 'bg-green-500/20 border border-green-500/50 text-green-300'
          }`}
        >
          <p className="font-semibold">{message.text}</p>
        </div>
      )}

      {/* Platform Fee Rate Settings */}
      <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50 mb-6">
        <div className="flex items-center mb-4">
          <svg className="w-6 h-6 text-blue-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-2xl font-bold text-blue-300">Platform Fee Rate</h2>
        </div>

        <p className="text-gray-400 mb-6">
          Set the platform fee rate charged on completed auction transactions. This fee is deducted from the seller's payout.
        </p>

        <form onSubmit={handleSaveFeeRate} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Fee Rate Input (as decimal) */}
            <div>
              <label htmlFor="feeRateDecimal" className="block text-sm font-medium text-gray-300 mb-2">
                Fee Rate (Decimal)
              </label>
              <input
                type="number"
                id="feeRateDecimal"
                value={platformFeeRate}
                onChange={handleFeeRateChange}
                step="0.001"
                min="0"
                max="1"
                className="w-full px-4 py-3 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-white text-lg"
                required
              />
              <p className="text-gray-500 text-xs mt-1">
                Enter as decimal (e.g., 0.03 = 3%, 0.05 = 5%)
              </p>
            </div>

            {/* Fee Rate Display (as percentage) */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Fee Rate (Percentage)
              </label>
              <div className="px-4 py-3 bg-blue-600/20 border border-blue-600/30 rounded-lg">
                <p className="text-3xl font-bold text-blue-300">
                  {(platformFeeRate * 100).toFixed(2)}%
                </p>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                This is the percentage shown to users
              </p>
            </div>
          </div>

          {/* Example Calculation */}
          <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-300 mb-3">Example Calculation</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Final Auction Price:</span>
                <span className="text-white font-medium">฿10,000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Platform Fee ({(platformFeeRate * 100).toFixed(2)}%):</span>
                <span className="text-red-400 font-medium">-฿{(10000 * platformFeeRate).toFixed(2)}</span>
              </div>
              <div className="border-t border-gray-700 pt-2 mt-2 flex justify-between">
                <span className="text-gray-300 font-semibold">Seller Receives:</span>
                <span className="text-green-400 font-bold text-lg">฿{(10000 * (1 - platformFeeRate)).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Quick Preset Buttons */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Quick Presets
            </label>
            <div className="flex flex-wrap gap-2">
              {[0, 0.01, 0.02, 0.03, 0.05, 0.07, 0.10].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlatformFeeRate(rate)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    platformFeeRate === rate
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  {(rate * 100).toFixed(0)}%
                </button>
              ))}
            </div>
          </div>

          {/* Warning for 0% fee */}
          {platformFeeRate === 0 && (
            <div className="bg-yellow-900/30 border border-yellow-600/50 rounded-lg p-4">
              <div className="flex items-start">
                <svg className="w-5 h-5 text-yellow-400 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <div>
                  <h4 className="text-yellow-300 font-medium mb-1">Warning: Zero Platform Fee</h4>
                  <p className="text-yellow-200 text-sm">
                    Setting the platform fee to 0% means no commission will be charged to sellers. 
                    Platform will not generate any revenue from auction transactions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Impact Information */}
          <div className="bg-blue-900/30 border border-blue-600/50 rounded-lg p-4">
            <h3 className="text-blue-300 font-semibold mb-3 flex items-center">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              ส่วนที่จะได้รับผลกระทบเมื่อปรับค่า Fee
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <div>
                  <p className="text-blue-200 font-medium">การชำระเงินให้ผู้ขาย (Seller Payout)</p>
                  <p className="text-blue-300 text-xs mt-1">
                    เมื่อประมูลเสร็จสิ้น ผู้ขายจะได้รับเงินหลังหักค่า platform fee - พบใน Post-Auction Management
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <div>
                  <p className="text-blue-200 font-medium">การแก้ไขข้อพิพาท (Dispute Resolution)</p>
                  <p className="text-blue-300 text-xs mt-1">
                    เมื่อแอดมินตัดสินข้อพิพาทให้ผู้ขายชนะ จะคำนวณเงินจ่ายหลังหักค่า fee
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <div>
                  <p className="text-blue-200 font-medium">Transaction Records</p>
                  <p className="text-blue-300 text-xs mt-1">
                    สร้างรายการ "platform_fee" ในประวัติธุรกรรมของผู้ขาย
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <div>
                  <p className="text-blue-200 font-medium">รายได้ของแพลตฟอร์ม (Platform Revenue)</p>
                  <p className="text-blue-300 text-xs mt-1">
                    ค่า fee ที่เก็บจะนับรวมเป็นรายได้ของแพลตฟอร์ม - ดูได้ใน Platform Stats
                  </p>
                </div>
              </div>
            </div>
            
            <div className="mt-4 pt-4 border-t border-blue-700/50">
              <p className="text-blue-200 text-xs">
                <strong>หมายเหตุ:</strong> การเปลี่ยนแปลงค่า fee จะมีผลกับการทำธุรกรรมใหม่เท่านั้น 
                ธุรกรรมที่เกิดขึ้นแล้วจะใช้ค่า fee ณ ขณะที่ทำธุรกรรม
              </p>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-700">
            <div className="text-sm text-gray-400">
              <p>Current fee rate will apply to all new completed auctions</p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 text-white font-medium hover:from-blue-500 hover:to-blue-400 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </span>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Settings History */}
      {settings.length > 0 && (
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-6 border border-gray-800/50">
          <h2 className="text-xl font-bold text-gray-300 mb-4">Settings History</h2>
          <div className="space-y-3">
            {settings.map((setting) => (
              <div key={setting._id} className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-medium">{setting.key}</p>
                    <p className="text-gray-400 text-sm">{setting.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-blue-300 font-bold text-lg">
                      {setting.key === 'platform_fee_rate' 
                        ? `${(setting.value * 100).toFixed(2)}%` 
                        : setting.value}
                    </p>
                    <p className="text-gray-500 text-xs mt-1">
                      {new Date(setting.updatedAt).toLocaleString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

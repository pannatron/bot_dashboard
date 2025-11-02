import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuctionBakuganSelector from './AuctionBakuganSelector';
import { IBakugan } from '@/app/lib/models/Bakugan';

type DurationMode = 'quick' | 'custom';
type StartMode = 'now' | 'scheduled';

const AuctionForm: React.FC = () => {
  const { data: session } = useSession();
  const router = useRouter();
  const [selectedBakugan, setSelectedBakugan] = useState<IBakugan | null>(null);
  const [startingPrice, setStartingPrice] = useState<number>(0);
  const [bidStep, setBidStep] = useState<number>(1);
  const [startMode, setStartMode] = useState<StartMode>('now');
  const [customStartTime, setCustomStartTime] = useState<string>('');
  const [durationMode, setDurationMode] = useState<DurationMode>('quick');
  const [duration, setDuration] = useState<number>(24); // Duration in hours for quick mode
  const [customEndTime, setCustomEndTime] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);

  // Redirect if not logged in
  useEffect(() => {
    if (!session) {
      router.push('/auth/signin?callbackUrl=/auctions/create');
    }
  }, [session, router]);

  // Helper function to get minimum datetime for custom start time (current time + 5 minutes)
  const getMinStartDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);
    return now.toISOString().slice(0, 16);
  };

  // Helper function to get maximum datetime for custom start time (current time + 48 hours)
  const getMaxStartDateTime = () => {
    const now = new Date();
    now.setHours(now.getHours() + 48);
    return now.toISOString().slice(0, 16);
  };

  // Helper function to get minimum datetime for custom end time
  const getMinEndDateTime = () => {
    if (startMode === 'scheduled' && customStartTime) {
      const startTime = new Date(customStartTime);
      startTime.setHours(startTime.getHours() + 1);
      return startTime.toISOString().slice(0, 16);
    } else {
      const now = new Date();
      now.setHours(now.getHours() + 1);
      return now.toISOString().slice(0, 16);
    }
  };

  // Helper function to get maximum datetime for custom end time
  const getMaxEndDateTime = () => {
    if (startMode === 'scheduled' && customStartTime) {
      const startTime = new Date(customStartTime);
      startTime.setHours(startTime.getHours() + 48);
      return startTime.toISOString().slice(0, 16);
    } else {
      const now = new Date();
      now.setHours(now.getHours() + 48);
      return now.toISOString().slice(0, 16);
    }
  };

  const handleBakuganSelect = (bakugan: IBakugan) => {
    setSelectedBakugan(bakugan);
    // Set default starting price to the current price of the Bakugan
    setStartingPrice(bakugan.currentPrice || 0);
    // Set default bid step based on price range
    if (bakugan.currentPrice && bakugan.currentPrice >= 1000) {
      setBidStep(50);
    } else if (bakugan.currentPrice && bakugan.currentPrice >= 100) {
      setBidStep(10);
    } else {
      setBidStep(1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedBakugan) {
      setError('Please select a Bakugan to auction');
      return;
    }
    
    if (startingPrice <= 0) {
      setError('Starting price must be greater than 0');
      return;
    }

    if (bidStep <= 0) {
      setError('Bid step must be greater than 0');
      return;
    }

    // Validate start time
    let startTime: Date;
    if (startMode === 'now') {
      startTime = new Date();
    } else {
      if (!customStartTime) {
        setError('Please select a start time for the auction');
        return;
      }
      
      const selectedStartTime = new Date(customStartTime);
      const now = new Date();
      const minTime = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes from now
      const maxTime = new Date(now.getTime() + 48 * 60 * 60 * 1000); // 48 hours from now
      
      if (selectedStartTime <= minTime) {
        setError('Start time must be at least 5 minutes from now');
        return;
      }
      
      if (selectedStartTime > maxTime) {
        setError('Start time cannot be more than 2 days from now');
        return;
      }
      
      startTime = selectedStartTime;
    }
    
    // Validate duration/end time
    let endTime: Date;
    if (durationMode === 'quick') {
      if (duration <= 0) {
        setError('Duration must be greater than 0 hours');
        return;
      }
      endTime = new Date(startTime.getTime() + duration * 60 * 60 * 1000);
    } else {
      if (!customEndTime) {
        setError('Please select an end time for the auction');
        return;
      }
      
      const selectedEndTime = new Date(customEndTime);
      const minEndTime = new Date(startTime.getTime() + 60 * 60 * 1000); // 1 hour after start
      const maxEndTime = new Date(startTime.getTime() + 48 * 60 * 60 * 1000); // 48 hours after start
      
      if (selectedEndTime <= minEndTime) {
        setError('End time must be at least 1 hour after start time');
        return;
      }
      
      if (selectedEndTime > maxEndTime) {
        setError('Auction duration cannot exceed 2 days');
        return;
      }
      
      endTime = selectedEndTime;
    }
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      const response = await fetch('/api/auctions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bakugan: selectedBakugan._id,
          startingPrice,
          bidStep,
          startTime,
          endTime,
        }),
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create auction');
      }
      
      const auction = await response.json();
      setSuccess(true);
      
      // Redirect to the auction page after a short delay
      setTimeout(() => {
        router.push(`/auctions/${auction._id}`);
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'An error occurred while creating the auction');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl p-8 border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
          <div className="text-center py-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-blue-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <h2 className="text-2xl font-bold text-blue-300 mb-2">Authentication Required</h2>
            <p className="text-gray-300 mb-6">Please sign in to create an auction</p>
            <Link 
              href="/auth/signin?callbackUrl=/auctions/create"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 inline-block"
            >
              Sign In to Continue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
        <div className="px-6 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-blue-300">Create New Auction</h1>
            <Link 
              href="/auctions"
              className="text-white bg-blue-600/30 hover:bg-blue-600/50 px-4 py-2 rounded-md text-sm font-medium transition-colors"
            >
              Back to Auctions
            </Link>
          </div>
        </div>
        
        <div className="p-6 text-gray-300">
          {error && (
            <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 p-4 mb-6 rounded-md">
              <div className="flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p>{error}</p>
              </div>
            </div>
          )}
          
          {success && (
            <div className="bg-green-900/30 border-l-4 border-green-500 text-green-300 p-4 mb-6 rounded-md">
              <div className="flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <p>Auction created successfully! Redirecting...</p>
              </div>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <AuctionBakuganSelector onSelect={handleBakuganSelect} />
            </div>
            
            {selectedBakugan && (
              <div className="bg-blue-900/30 p-4 rounded-lg border border-blue-800/50">
                <h3 className="font-medium text-blue-300 mb-2 flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Selected Bakugan
                </h3>
                <div className="flex items-center">
                  {selectedBakugan.imageUrl ? (
                    <img 
                      src={selectedBakugan.imageUrl} 
                      alt={selectedBakugan.names[0]} 
                      className="w-20 h-20 object-contain bg-white rounded-md shadow-sm mr-4"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-gray-100 rounded-md flex items-center justify-center text-gray-400 mr-4">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-white">{selectedBakugan.names[0]}</p>
                    <p className="text-sm text-gray-300">
                      {selectedBakugan.element} | {selectedBakugan.size} | {selectedBakugan.specialProperties}
                    </p>
                    <p className="text-sm font-medium text-blue-300 mt-1">
                      Current Price: THB {selectedBakugan.currentPrice?.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Starting Price (THB)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-gray-400 text-sm">THB</span>
                  </div>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={startingPrice}
                    onChange={(e) => setStartingPrice(parseFloat(e.target.value) || 0)}
                    className="w-full pl-12 pr-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                    required
                  />
                </div>
                <p className="mt-1 text-xs text-gray-400">Set a competitive starting price to attract bidders</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Bid Step (THB)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-gray-400 text-sm">THB</span>
                  </div>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={bidStep}
                    onChange={(e) => setBidStep(parseFloat(e.target.value) || 1)}
                    className="w-full pl-12 pr-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                    required
                  />
                </div>
                <p className="mt-1 text-xs text-gray-400">Minimum amount bidders must increase their bid</p>
              </div>
            </div>

            {/* Start Time Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Auction Start Time
              </label>
              
              {/* Start Mode Toggle */}
              <div className="flex space-x-1 mb-4 bg-gray-800/50 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStartMode('now')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    startMode === 'now'
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-400 hover:text-gray-300'
                  }`}
                >
                  Start Now
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('scheduled')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    startMode === 'scheduled'
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-400 hover:text-gray-300'
                  }`}
                >
                  Schedule Start Time
                </button>
              </div>

              {startMode === 'scheduled' && (
                <div className="mb-4">
                  <input
                    type="datetime-local"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    min={getMinStartDateTime()}
                    max={getMaxStartDateTime()}
                    className="w-full px-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                    required={startMode === 'scheduled'}
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    Schedule auction start time (maximum 2 days from now)
                  </p>
                </div>
              )}
            </div>

            {/* Duration Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Auction Duration
              </label>
              
              {/* Duration Mode Toggle */}
              <div className="flex space-x-1 mb-4 bg-gray-800/50 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDurationMode('quick')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    durationMode === 'quick'
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-400 hover:text-gray-300'
                  }`}
                >
                  Quick Duration
                </button>
                <button
                  type="button"
                  onClick={() => setDurationMode('custom')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    durationMode === 'custom'
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-400 hover:text-gray-300'
                  }`}
                >
                  Custom End Time
                </button>
              </div>

              {durationMode === 'quick' ? (
                <div>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                    required
                  >
                    <option value="0.05">3 minutes</option>
                    <option value="1">1 hour</option>
                    <option value="3">3 hours</option>
                    <option value="12">12 hours</option>
                    <option value="24">24 hours</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-400">Choose a quick duration for your auction</p>
                </div>
              ) : (
                <div>
                  <input
                    type="datetime-local"
                    value={customEndTime}
                    onChange={(e) => setCustomEndTime(e.target.value)}
                    min={getMinEndDateTime()}
                    max={getMaxEndDateTime()}
                    className="w-full px-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
                    required={durationMode === 'custom'}
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    Set a specific end time (maximum 2 days duration)
                  </p>
                </div>
              )}
            </div>
            
            <div className="pt-6 border-t border-gray-700">
              <button
                type="submit"
                disabled={isSubmitting || !selectedBakugan}
                className={`w-full py-3 px-4 rounded-lg text-white font-medium flex items-center justify-center ${
                  isSubmitting || !selectedBakugan
                    ? 'bg-gray-600 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-md'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creating Auction...
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Create Auction
                  </>
                )}
              </button>
              <p className="text-center mt-4 text-sm text-gray-400">
                By creating an auction, you agree to our <a href="#" className="text-blue-400 hover:text-blue-300">Terms of Service</a>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AuctionForm;

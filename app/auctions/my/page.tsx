'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { format, differenceInSeconds, isPast } from 'date-fns';
import { formatDistanceToNow } from 'date-fns';
import { th } from 'date-fns/locale';

interface Auction {
  _id: string;
  bakugan: {
    _id: string;
    names: string[];
    imageUrl?: string;
    element: string;
    size: string;
    currentPrice: number;
  };
  seller: {
    _id: string;
    username: string;
    name?: string;
    image?: string;
  };
  startingPrice: number;
  currentPrice: number;
  startTime: string;
  endTime: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  bids: any[];
  winner?: {
    _id: string;
    username: string;
    name?: string;
    image?: string;
  };
}

const MyAuctionsPage: React.FC = () => {
  const { data: session, status } = useSession();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('active');

  // Redirect if not logged in
  useEffect(() => {
    if (status !== 'loading' && !session) {
      window.location.href = '/auth/signin?callbackUrl=/auctions/my';
    }
  }, [session, status]);

  // Fetch auctions
  useEffect(() => {
    const fetchAuctions = async () => {
      if (!session?.user?.id) return;
      
      try {
        setLoading(true);
        
        // Build the query parameters
        let queryParams = `status=${statusFilter}&seller=${session.user.id}`;
        
        const response = await fetch(`/api/auctions?${queryParams}`);
        
        if (!response.ok) {
          throw new Error('Failed to fetch auctions');
        }
        
        const data = await response.json();
        
        // Set auctions directly from API response
        setAuctions(data.auctions || []);
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching auctions');
      } finally {
        setLoading(false);
      }
    };
    
    if (session?.user?.id) {
      fetchAuctions();
    }
  }, [statusFilter, session]);

  if (status === 'loading' || loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
              <h1 className="text-2xl font-bold text-blue-300">My Auctions</h1>
              <div className="animate-pulse bg-gray-800/70 h-10 w-64 rounded-lg"></div>
            </div>
            <div className="animate-pulse grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(3)].map((_, index) => (
                <div key={index} className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl overflow-hidden border border-gray-700/50 shadow-lg">
                  <div className="h-48 bg-black/30"></div>
                  <div className="p-4">
                    <div className="h-6 bg-gray-800/70 rounded-lg w-3/4 mb-2"></div>
                    <div className="h-4 bg-gray-800/70 rounded-lg w-1/2 mb-4"></div>
                    <div className="h-10 bg-blue-900/20 rounded-lg mb-3 border border-blue-800/30"></div>
                    <div className="flex justify-between">
                      <div className="h-4 bg-gray-800/70 rounded-lg w-1/4"></div>
                      <div className="h-4 bg-gray-800/70 rounded-lg w-1/3"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
          {/* Header with title and create button */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <h1 className="text-2xl font-bold text-blue-300">My Auctions</h1>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/orders"
                className="px-4 py-2 bg-green-600/20 text-green-300 rounded-lg hover:bg-green-600/30 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 flex items-center justify-center border border-green-500/30"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                View Orders & Shipping
              </Link>
              <Link
                href="/auctions"
                className="px-4 py-2 bg-gray-800/50 text-gray-300 rounded-lg hover:bg-gray-700/50 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 flex items-center justify-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to All Auctions
              </Link>
              <Link
                href="/auctions/create"
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 shadow-md flex items-center justify-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Create Auction
              </Link>
            </div>
          </div>
          
          {/* Filters */}
          <div className="flex rounded-md overflow-hidden border border-blue-500/30 mb-6">
            <button
              onClick={() => setStatusFilter('active')}
              className={`flex-1 px-3 py-1.5 text-xs font-medium ${
                statusFilter === 'active'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              } transition-colors`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`flex-1 px-3 py-1.5 text-xs font-medium ${
                statusFilter === 'pending'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              } transition-colors`}
            >
              Pending
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              className={`flex-1 px-3 py-1.5 text-xs font-medium ${
                statusFilter === 'completed'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/50'
              } transition-colors`}
            >
              Completed
            </button>
          </div>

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

          {/* Auctions List */}
          {auctions.length === 0 ? (
              <div className="bg-blue-900/20 rounded-lg p-8 text-center border border-blue-800/30">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-blue-400 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h2 className="text-xl font-medium text-blue-300 mb-2">No auctions found</h2>
                <p className="text-gray-300 mb-6">
                  {`You don't have any ${statusFilter} auctions.`}
                </p>
                <Link
                  href="/auctions/create"
                  className="inline-block px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 shadow-md"
                >
                  Create an Auction
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {auctions.map((auction) => {
                if (auction.status === 'completed') {
                  return (
                    <div
                      key={auction._id}
                      className="bg-gradient-to-b from-gray-700/30 to-gray-800/30 opacity-70 rounded-xl overflow-hidden border border-gray-700/50 shadow-lg cursor-not-allowed"
                    >
                      {/* Non-clickable completed auction */}
                      <div className="relative h-48 bg-black/30 flex items-center justify-center p-4">
                        {auction.bakugan?.imageUrl ? (
                          <img
                            src={auction.bakugan.imageUrl}
                            alt={auction.bakugan.names[0]}
                            className="h-full w-full object-contain grayscale"
                          />
                        ) : (
                          <div className="text-gray-400 flex items-center justify-center h-full">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="absolute top-2 right-2">
                          <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            Completed
                          </span>
                        </div>
                        
                        {/* Completed auction overlay */}
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm">
                          <div className="bg-gray-800/80 px-4 py-2 rounded-lg border border-gray-600 transform rotate-[-15deg] shadow-lg">
                            <span className="text-xl font-bold text-gray-300">AUCTION ENDED</span>
                          </div>
                        </div>
                      </div>
                      <div className="p-4">
                        <h2 className="text-lg font-semibold mb-1 text-white">
                          {auction.bakugan?.names[0] || 'Bakugan'}
                        </h2>
                        <p className="text-sm text-gray-400 mb-3">
                          {auction.bakugan?.element} | {auction.bakugan?.size}
                        </p>
                        <div className="flex justify-between items-center mb-3 bg-blue-900/20 p-2 rounded-lg border border-blue-800/30">
                          <span className="text-sm text-gray-300">Final Bid:</span>
                          <span className="text-lg font-bold text-blue-400">
                            THB {auction.currentPrice.toFixed(2)}
                          </span>
                        </div>
                        {/* Total Bids */}
                        <div className="flex justify-between items-center mb-3 text-sm text-gray-400">
                          <span className="flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                            </svg>
                            Total Bids:
                          </span>
                          <span className="font-medium text-blue-400">
                            {auction.bids.length}
                          </span>
                        </div>
                        
                        <div className="bg-gray-800/50 p-2 rounded-lg border border-gray-700/50 text-center">
                          <span className="text-sm text-gray-400">
                            Completed
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <Link
                      key={auction._id}
                      href={`/auctions/${auction._id}`}
                      className="bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-xl overflow-hidden border border-gray-700/50 shadow-lg hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all duration-300 transform hover:scale-[1.02] group"
                    >
                      <div className="relative h-48 bg-black/30 flex items-center justify-center p-4">
                        {auction.bakugan?.imageUrl ? (
                          <img
                            src={auction.bakugan.imageUrl}
                            alt={auction.bakugan.names[0]}
                            className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="text-gray-400 flex items-center justify-center h-full">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="absolute top-2 right-2">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-medium ${
                              auction.status === 'active'
                                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                : auction.status === 'pending'
                                ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                : 'bg-red-500/20 text-red-400 border border-red-500/30'
                            }`}
                          >
                            {auction.status.charAt(0).toUpperCase() + auction.status.slice(1)}
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h2 className="text-lg font-semibold mb-1 text-white group-hover:text-blue-300 transition-colors">
                          {auction.bakugan?.names[0] || 'Bakugan'}
                        </h2>
                        <p className="text-sm text-gray-400 mb-3">
                          {auction.bakugan?.element} | {auction.bakugan?.size}
                        </p>
                        <div className="flex justify-between items-center mb-3 bg-blue-900/20 p-2 rounded-lg border border-blue-800/30">
                          <span className="text-sm text-gray-300">Current Bid:</span>
                          <span className="text-lg font-bold text-blue-400">
                            THB {auction.currentPrice.toFixed(2)}
                          </span>
                        </div>
                        {/* Total Bids */}
                        <div className="flex justify-between items-center mb-3 text-sm text-gray-400">
                          <span className="flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                            </svg>
                            Total Bids:
                          </span>
                          <span className="font-medium text-blue-400">
                            {auction.bids.length}
                          </span>
                        </div>
                        
                        {/* Auction End Time - Larger for active auctions */}
                        {auction.status === 'active' && !isPast(new Date(auction.endTime)) ? (
                          <ActiveAuctionCountdown endTime={auction.endTime} />
                        ) : (
                          <AuctionCountdown endTime={auction.endTime} status={auction.status} />
                        )}
                      </div>
                    </Link>
                  );
                }
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Auction Countdown Component
const AuctionCountdown = ({ endTime, status }: { endTime: string, status: string }) => {
  const [countdown, setCountdown] = useState<{days: number, hours: number, minutes: number, seconds: number}>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });
  const [hasEnded, setHasEnded] = useState(false);
  
  useEffect(() => {
    const end = new Date(endTime);
    setHasEnded(isPast(end) || status !== 'active');
    
    const updateCountdown = () => {
      const now = new Date();
      if (isPast(end) || status !== 'active') {
        setHasEnded(true);
        return;
      }
      
      const totalSeconds = Math.max(0, differenceInSeconds(end, now));
      
      const days = Math.floor(totalSeconds / (24 * 60 * 60));
      const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
      const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
      const seconds = Math.floor(totalSeconds % 60);
      
      setCountdown({days, hours, minutes, seconds});
    };
    
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    
    return () => clearInterval(interval);
  }, [endTime, status]);
  
  // Helper function to format countdown number with leading zero
  const formatCountdownNumber = (num: number): string => {
    return num.toString().padStart(2, '0');
  };
  
  if (hasEnded) {
    return (
      <div className="bg-gray-800/50 p-2 rounded-lg border border-gray-700/50 text-center">
        <span className="text-sm text-gray-400">
          {status === 'active' ? 'Auction Ended' : status === 'completed' ? 'Completed' : status === 'cancelled' ? 'Cancelled' : 'Pending'}
        </span>
      </div>
    );
  }
  
  return (
    <div className="text-sm text-gray-400">
      <div className="flex items-center justify-between mb-1">
        <span className="flex items-center">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Ends in:
        </span>
      </div>
      <div className="flex items-center gap-1 text-white">
        <span className="font-medium text-blue-400">{formatCountdownNumber(countdown.days)}d</span>
        <span className="text-gray-500">:</span>
        <span className="font-medium text-blue-400">{formatCountdownNumber(countdown.hours)}h</span>
        <span className="text-gray-500">:</span>
        <span className="font-medium text-blue-400">{formatCountdownNumber(countdown.minutes)}m</span>
        <span className="text-gray-500">:</span>
        <span className="font-medium text-blue-400 animate-pulse">{formatCountdownNumber(countdown.seconds)}s</span>
      </div>
    </div>
  );
};

// Active Auction Countdown Component
const ActiveAuctionCountdown = ({ endTime }: { endTime: string }) => {
  const [countdown, setCountdown] = useState<{days: number, hours: number, minutes: number, seconds: number}>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });
  
  useEffect(() => {
    const end = new Date(endTime);
    
    const updateCountdown = () => {
      const now = new Date();
      if (isPast(end)) {
        return;
      }
      
      const totalSeconds = Math.max(0, differenceInSeconds(end, now));
      
      const days = Math.floor(totalSeconds / (24 * 60 * 60));
      const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
      const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
      const seconds = Math.floor(totalSeconds % 60);
      
      setCountdown({days, hours, minutes, seconds});
    };
    
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    
    return () => clearInterval(interval);
  }, [endTime]);
  
  // Helper function to format countdown number with leading zero
  const formatCountdownNumber = (num: number): string => {
    return num.toString().padStart(2, '0');
  };
  
  return (
    <div className="bg-blue-900/30 p-3 rounded-lg border border-blue-800/50 mt-3">
      <div className="text-xs text-blue-400 mb-1 uppercase tracking-wider font-medium text-center">Ends in</div>
      <div className="flex items-center justify-center gap-2 text-white">
        <div className="flex flex-col items-center">
          <span className="text-lg font-bold text-blue-300">{formatCountdownNumber(countdown.days)}</span>
          <span className="text-xs text-gray-400">Days</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className="text-lg font-bold text-blue-300">{formatCountdownNumber(countdown.hours)}</span>
          <span className="text-xs text-gray-400">Hrs</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className="text-lg font-bold text-blue-300">{formatCountdownNumber(countdown.minutes)}</span>
          <span className="text-xs text-gray-400">Min</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className="text-lg font-bold text-blue-300 animate-pulse">{formatCountdownNumber(countdown.seconds)}</span>
          <span className="text-xs text-gray-400">Sec</span>
        </div>
      </div>
    </div>
  );
};

export default MyAuctionsPage;

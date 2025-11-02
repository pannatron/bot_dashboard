'use client';

import React, { useState, useEffect } from 'react';
import { differenceInSeconds, isPast } from 'date-fns';

interface AuctionCountdownProps {
  endTime: string;
  status: string;
  isElite?: boolean;
}

const AuctionCountdown: React.FC<AuctionCountdownProps> = ({ endTime, status, isElite = false }) => {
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
      <div className={`p-2 rounded-lg text-center ${
        isElite 
          ? 'bg-purple-900/30 border border-purple-700/50' 
          : 'bg-gray-800/50 border border-gray-700/50'
      }`}>
        <span className={`text-sm ${isElite ? 'text-purple-300' : 'text-gray-400'}`}>
          {status === 'active' ? 'Auction Ended' : status === 'completed' ? 'Completed' : status === 'cancelled' ? 'Cancelled' : 'Pending'}
        </span>
      </div>
    );
  }
  
  return (
    <div className="text-sm text-gray-400">
      <div className="flex items-center justify-between mb-1">
        <span className="flex items-center">
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 mr-1 ${isElite ? 'text-purple-400' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Ends in:
        </span>
      </div>
      <div className="flex items-center gap-1 text-white">
        <span className={`font-medium ${isElite ? 'text-purple-400' : 'text-blue-400'}`}>{formatCountdownNumber(countdown.days)}d</span>
        <span className="text-gray-500">:</span>
        <span className={`font-medium ${isElite ? 'text-purple-400' : 'text-blue-400'}`}>{formatCountdownNumber(countdown.hours)}h</span>
        <span className="text-gray-500">:</span>
        <span className={`font-medium ${isElite ? 'text-purple-400' : 'text-blue-400'}`}>{formatCountdownNumber(countdown.minutes)}m</span>
        <span className="text-gray-500">:</span>
        <span className={`font-medium animate-pulse ${isElite ? 'text-purple-400' : 'text-blue-400'}`}>{formatCountdownNumber(countdown.seconds)}s</span>
      </div>
    </div>
  );
};

export default AuctionCountdown;

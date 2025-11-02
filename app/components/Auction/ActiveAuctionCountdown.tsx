'use client';

import React, { useState, useEffect } from 'react';
import { differenceInSeconds, isPast } from 'date-fns';

interface ActiveAuctionCountdownProps {
  endTime: string;
  isElite?: boolean;
}

const ActiveAuctionCountdown: React.FC<ActiveAuctionCountdownProps> = ({ endTime, isElite = false }) => {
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
    <div className={`p-3 rounded-lg border mt-3 ${
      isElite 
        ? 'bg-purple-900/30 border-purple-700/50 elite-price-highlight' 
        : 'bg-blue-900/30 border-blue-800/50'
    }`}>
      <div className={`text-xs mb-1 uppercase tracking-wider font-medium text-center ${
        isElite ? 'text-purple-400' : 'text-blue-400'
      }`}>
        Ends in
      </div>
      <div className="flex items-center justify-center gap-2 text-white">
        <div className="flex flex-col items-center">
          <span className={`text-lg font-bold ${
            isElite ? 'text-purple-300 elite-text-glow' : 'text-blue-300'
          }`}>{formatCountdownNumber(countdown.days)}</span>
          <span className="text-xs text-gray-400">Days</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className={`text-lg font-bold ${
            isElite ? 'text-purple-300 elite-text-glow' : 'text-blue-300'
          }`}>{formatCountdownNumber(countdown.hours)}</span>
          <span className="text-xs text-gray-400">Hrs</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className={`text-lg font-bold ${
            isElite ? 'text-purple-300 elite-text-glow' : 'text-blue-300'
          }`}>{formatCountdownNumber(countdown.minutes)}</span>
          <span className="text-xs text-gray-400">Min</span>
        </div>
        <span className="text-lg font-bold text-gray-500">:</span>
        <div className="flex flex-col items-center">
          <span className={`text-lg font-bold animate-pulse ${
            isElite ? 'text-purple-300 elite-text-glow' : 'text-blue-300'
          }`}>{formatCountdownNumber(countdown.seconds)}</span>
          <span className="text-xs text-gray-400">Sec</span>
        </div>
      </div>
    </div>
  );
};

export default ActiveAuctionCountdown;

'use client';

import React, { useState, useEffect } from 'react';
import { differenceInSeconds, isPast, differenceInHours, differenceInMinutes } from 'date-fns';

interface PendingAuctionCountdownProps {
  startTime: string;
  endTime: string;
  isElite?: boolean;
}

const PendingAuctionCountdown: React.FC<PendingAuctionCountdownProps> = ({ startTime, endTime, isElite = false }) => {
  const [countdown, setCountdown] = useState<{days: number, hours: number, minutes: number, seconds: number}>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });
  const [hasStarted, setHasStarted] = useState(false);
  const [auctionDuration, setAuctionDuration] = useState<string>('');
  
  useEffect(() => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    setHasStarted(isPast(start));
    
    // Calculate auction duration
    const durationHours = differenceInHours(end, start);
    const durationMinutes = differenceInMinutes(end, start) % 60;
    
    if (durationHours >= 24) {
      const days = Math.floor(durationHours / 24);
      const hours = durationHours % 24;
      setAuctionDuration(`${days}d ${hours}h`);
    } else if (durationHours > 0) {
      setAuctionDuration(`${durationHours}h ${durationMinutes}m`);
    } else {
      setAuctionDuration(`${durationMinutes}m`);
    }
    
    const updateCountdown = () => {
      const now = new Date();
      if (isPast(start)) {
        setHasStarted(true);
        return;
      }
      
      const totalSeconds = Math.max(0, differenceInSeconds(start, now));
      
      const days = Math.floor(totalSeconds / (24 * 60 * 60));
      const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
      const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
      const seconds = Math.floor(totalSeconds % 60);
      
      setCountdown({days, hours, minutes, seconds});
    };
    
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    
    return () => clearInterval(interval);
  }, [startTime, endTime]);
  
  // Helper function to format countdown number with leading zero
  const formatCountdownNumber = (num: number): string => {
    return num.toString().padStart(2, '0');
  };
  
  if (hasStarted) {
    return (
      <div className={`p-3 rounded-lg text-center ${
        isElite 
          ? 'bg-purple-900/30 border border-purple-700/50' 
          : 'bg-gray-800/50 border border-gray-700/50'
      }`}>
        <span className={`text-sm ${isElite ? 'text-purple-300' : 'text-gray-400'}`}>
          Auction Started
        </span>
      </div>
    );
  }
  
  return (
    <div className="space-y-3">
      {/* Large Countdown Display */}
      <div className={`p-4 rounded-lg text-center ${
        isElite 
          ? 'bg-purple-900/30 border border-purple-700/50' 
          : 'bg-gray-800/50 border border-gray-700/50'
      }`}>
        <div className="flex items-center justify-center mb-2">
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 mr-2 ${isElite ? 'text-purple-400' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className={`text-sm font-medium ${isElite ? 'text-purple-300' : 'text-gray-300'}`}>
            Starts in:
          </span>
        </div>
        
        {/* Big Countdown Numbers */}
        <div className="flex items-center justify-center gap-2">
          {countdown.days > 0 && (
            <>
              <div className="text-center">
                <div className={`text-2xl font-bold ${isElite ? 'text-purple-300' : 'text-white'}`}>
                  {formatCountdownNumber(countdown.days)}
                </div>
                <div className={`text-xs ${isElite ? 'text-purple-400' : 'text-gray-400'}`}>days</div>
              </div>
              <span className={`text-xl ${isElite ? 'text-purple-500' : 'text-gray-500'}`}>:</span>
            </>
          )}
          
          <div className="text-center">
            <div className={`text-2xl font-bold ${isElite ? 'text-purple-300' : 'text-white'}`}>
              {formatCountdownNumber(countdown.hours)}
            </div>
            <div className={`text-xs ${isElite ? 'text-purple-400' : 'text-gray-400'}`}>hours</div>
          </div>
          
          <span className={`text-xl ${isElite ? 'text-purple-500' : 'text-gray-500'}`}>:</span>
          
          <div className="text-center">
            <div className={`text-2xl font-bold ${isElite ? 'text-purple-300' : 'text-white'}`}>
              {formatCountdownNumber(countdown.minutes)}
            </div>
            <div className={`text-xs ${isElite ? 'text-purple-400' : 'text-gray-400'}`}>mins</div>
          </div>
          
          <span className={`text-xl ${isElite ? 'text-purple-500' : 'text-gray-500'}`}>:</span>
          
          <div className="text-center">
            <div className={`text-2xl font-bold animate-pulse ${isElite ? 'text-purple-300' : 'text-white'}`}>
              {formatCountdownNumber(countdown.seconds)}
            </div>
            <div className={`text-xs ${isElite ? 'text-purple-400' : 'text-gray-400'}`}>secs</div>
          </div>
        </div>
      </div>
      
      {/* Auction Duration */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-400">Duration:</span>
        <span className={`font-medium ${isElite ? 'text-purple-400' : 'text-gray-300'}`}>
          {auctionDuration}
        </span>
      </div>
    </div>
  );
};

export default PendingAuctionCountdown;

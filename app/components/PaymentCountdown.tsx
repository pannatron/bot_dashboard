'use client';

import { useState, useEffect } from 'react';

interface PaymentCountdownProps {
  deadline: string;
  isOverdue?: boolean;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export default function PaymentCountdown({ deadline, isOverdue = false }: PaymentCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const calculateTimeLeft = () => {
      const difference = new Date(deadline).getTime() - new Date().getTime();
      
      if (difference > 0) {
        return {
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60)
        };
      }
      
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    };

    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    // Set initial value
    setTimeLeft(calculateTimeLeft());

    return () => clearInterval(timer);
  }, [deadline, mounted]);

  if (!mounted) {
    return (
      <div className="flex items-center gap-2">
        <span>⏰</span>
        <span className="text-sm">Loading...</span>
      </div>
    );
  }

  const isExpired = timeLeft.days === 0 && timeLeft.hours === 0 && timeLeft.minutes === 0 && timeLeft.seconds === 0;

  if (isExpired || isOverdue) {
    return (
      <div className="flex items-center gap-2 text-red-400">
        <span>⚠️</span>
        <span className="text-sm font-medium">Payment Overdue</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span>⏰</span>
      <div className="flex items-center gap-1 text-sm">
        <span className="font-medium">Payment Due in:</span>
        <div className="flex items-center gap-1 font-mono">
          {timeLeft.days > 0 && (
            <>
              <span className="bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded text-xs">
                {timeLeft.days}d
              </span>
            </>
          )}
          <span className="bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded text-xs">
            {String(timeLeft.hours).padStart(2, '0')}h
          </span>
          <span className="bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded text-xs">
            {String(timeLeft.minutes).padStart(2, '0')}m
          </span>
          <span className="bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded text-xs">
            {String(timeLeft.seconds).padStart(2, '0')}s
          </span>
        </div>
      </div>
    </div>
  );
}

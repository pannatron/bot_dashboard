'use client';

import React from 'react';
import Link from 'next/link';

interface ErrorStateProps {
  error: string;
}

const ErrorState: React.FC<ErrorStateProps> = ({ error }) => {
  return (
    <div className="bg-red-900/30 border-l-4 border-red-500 text-red-300 p-4 mb-6 rounded-md">
      <div className="flex items-center">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <p>{error}</p>
      </div>
      <div className="mt-4 flex justify-end">
        <Link 
          href="/auctions"
          className="text-white bg-red-600/30 hover:bg-red-600/50 px-4 py-2 rounded-md text-sm font-medium transition-colors border border-red-500/30"
        >
          Refresh
        </Link>
      </div>
    </div>
  );
};

export default ErrorState;

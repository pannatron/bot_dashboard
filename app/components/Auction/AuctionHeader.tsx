'use client';

import React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

const AuctionHeader: React.FC = () => {
  const { data: session } = useSession();

  return (
    <div className="flex justify-between items-center mb-6">
      <h1 className="text-2xl font-bold text-blue-300">Bakugan Auctions</h1>
      {session?.user && (
        <Link
          href="/auctions/my"
          className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 shadow-md flex items-center justify-center"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          My Auctions
        </Link>
      )}
    </div>
  );
};

export default AuctionHeader;

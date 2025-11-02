'use client';

import React from 'react';
import Link from 'next/link';

const EmptyAuctionState: React.FC = () => {
  return (
    <div className="bg-blue-900/20 rounded-lg p-8 text-center border border-blue-800/30">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-blue-400 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
      <h2 className="text-xl font-medium text-blue-300 mb-2">No auctions found</h2>
      <p className="text-gray-300 mb-6">
        There are no auctions available at the moment.
      </p>
      <Link
        href="/auctions/create"
        className="inline-block px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg hover:from-blue-500 hover:to-blue-400 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 shadow-md"
      >
        Create an Auction
      </Link>
    </div>
  );
};

export default EmptyAuctionState;

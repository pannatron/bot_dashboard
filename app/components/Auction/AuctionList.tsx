'use client';

import React from 'react';
import { Auction } from '@/app/types/auction';
import { AuctionCard } from './index';
import { CompletedAuctionCard } from './index';
import { EmptyAuctionState } from './index';
import AuctionListLoadingState from './AuctionListLoadingState';

interface AuctionListProps {
  auctions: Auction[];
  loading?: boolean;
}

const AuctionList: React.FC<AuctionListProps> = React.memo(({ auctions, loading = false }) => {
  if (loading) {
    return <AuctionListLoadingState />;
  }
  
  if (auctions.length === 0) {
    return <EmptyAuctionState />;
  }

  // No need to sort here anymore since API handles sorting
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {auctions.map((auction) => {
        if (auction.status === 'completed') {
          return <CompletedAuctionCard key={auction._id} auction={auction} />;
        } else {
          return <AuctionCard key={auction._id} auction={auction} />;
        }
      })}
    </div>
  );
});

AuctionList.displayName = 'AuctionList';

export default AuctionList;

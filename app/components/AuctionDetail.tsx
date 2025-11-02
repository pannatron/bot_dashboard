'use client';

import React from 'react';
import AuctionDetail from './AuctionDetail/AuctionDetail';

interface AuctionDetailProps {
  auctionId: string;
}

const AuctionDetailWrapper: React.FC<AuctionDetailProps> = ({ auctionId }) => {
  return <AuctionDetail auctionId={auctionId} />;
};

export default AuctionDetailWrapper;

'use client';

import React, { useState } from 'react';
import { 
  AuctionHeader, 
  AuctionList, 
  LoadingState, 
  ErrorState,
  AuctionPagination 
} from '@/app/components/Auction';
import CompactAuctionPagination from '@/app/components/Auction/CompactAuctionPagination';
import AuctionFilters, { AuctionFilters as AuctionFiltersType } from '@/app/components/AuctionFilters';
import { usePaginatedAuctions } from '@/app/hooks/usePaginatedAuctions';

const AuctionsPage: React.FC = () => {
  const [filters, setFilters] = useState<AuctionFiltersType>({
    search: '',
    element: '',
    series: '',
    status: ''
  });

  const { 
    auctions, 
    loading, 
    error, 
    currentPage, 
    totalPages, 
    totalCount, 
    hasNextPage, 
    hasPrevPage, 
    itemsPerPage,
    setPage, 
    setItemsPerPage,
    refetch 
  } = usePaginatedAuctions(filters);

  const handleFiltersChange = (newFilters: AuctionFiltersType) => {
    setFilters(newFilters);
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
            <AuctionHeader />
            <AuctionFilters onFiltersChange={handleFiltersChange} loading={loading} />
            <AuctionList auctions={[]} loading={loading} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
          <AuctionHeader />
          <AuctionFilters onFiltersChange={handleFiltersChange} loading={loading} />
          {error ? (
            <ErrorState error={error} />
          ) : (
            <>
              {/* Top Compact Pagination */}
              <CompactAuctionPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                hasNextPage={hasNextPage}
                hasPrevPage={hasPrevPage}
                onPageChange={setPage}
                loading={loading}
                itemsPerPage={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
              />
              <AuctionList auctions={auctions} loading={loading} />
              {/* Bottom Full Pagination */}
              <AuctionPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                hasNextPage={hasNextPage}
                hasPrevPage={hasPrevPage}
                onPageChange={setPage}
                loading={loading}
                position="bottom"
                itemsPerPage={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(AuctionsPage);

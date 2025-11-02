'use client';

import { useState, useEffect, useRef } from 'react';
import { IBakugan } from '@/app/lib/models/Bakugan';
import { elements } from '@/app/types/bakugan';

interface AuctionBakuganSelectorProps {
  onSelect: (bakugan: IBakugan) => void;
}

const AuctionBakuganSelector: React.FC<AuctionBakuganSelectorProps> = ({ onSelect }) => {
  const [bakugans, setBakugans] = useState<IBakugan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [elementFilter, setElementFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [filteredBakugans, setFilteredBakugans] = useState<IBakugan[]>([]);
  const [nameSuggestions, setNameSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionRef = useRef<HTMLDivElement>(null);

  // Fetch bakugans and their price history from API
  useEffect(() => {
    const fetchBakugans = async () => {
      try {
        setLoading(true);
        // Use a larger limit to ensure we get all Bakugan
        const response = await fetch('/api/bakugan?limit=100');
        
        if (!response.ok) {
          throw new Error('Failed to fetch Bakugan data');
        }
        
        const data = await response.json();
        const bakuganItems = data.items || data.bakugans || [];
        console.log('Fetched Bakugan items:', bakuganItems.length);
        
        // Fetch price history for all bakugans
        const bakuganIds = bakuganItems.map((item: any) => item._id?.toString());
        
        // Only fetch price history if we have bakugan items
        if (bakuganIds.length > 0) {
          try {
            // Fetch the most recent price for each bakugan
            const priceHistoryResponse = await fetch('/api/price-history/latest', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ bakuganIds }),
            });
            
            if (priceHistoryResponse.ok) {
              const priceHistoryData = await priceHistoryResponse.json();
              
              // Update bakugan items with the latest price from price history
              const updatedBakuganItems = bakuganItems.map((bakugan: IBakugan) => {
                const latestPrice = priceHistoryData.find(
                  (ph: any) => ph.bakuganId.toString() === bakugan._id?.toString()
                );
                
                if (latestPrice) {
                  return {
                    ...bakugan,
                    currentPrice: latestPrice.price,
                  };
                }
                
                return bakugan;
              });
              
              setBakugans(updatedBakuganItems);
            } else {
              // If price history fetch fails, still use the bakugan items
              setBakugans(bakuganItems);
            }
          } catch (priceHistoryError) {
            console.error('Error fetching price history:', priceHistoryError);
            // If price history fetch fails, still use the bakugan items
            setBakugans(bakuganItems);
          }
        } else {
          setBakugans(bakuganItems);
        }
        
        // Start with empty filtered results
        setFilteredBakugans([]);
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching Bakugan data');
      } finally {
        setLoading(false);
      }
    };
    
    fetchBakugans();
  }, []);

  // Generate name suggestions based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setNameSuggestions([]);
      return;
    }
    
    const term = searchTerm.toLowerCase();
    const suggestions = bakugans
      .flatMap(bakugan => bakugan.names)
      .filter((name, index, self) => 
        name.toLowerCase().includes(term) && 
        self.indexOf(name) === index
      )
      .slice(0, 10);
    
    setNameSuggestions(suggestions);
  }, [searchTerm, bakugans]);

  // Filter bakugans based on search term and filters
  useEffect(() => {
    // Only show filtered results when there's a search term or filter applied
    if (!searchTerm.trim() && !elementFilter && !sizeFilter) {
      setFilteredBakugans([]);
      return;
    }
    
    let filtered = [...bakugans];
    
    // Filter by name
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(bakugan => {
        // Search by name
        const nameMatch = bakugan.names.some(name => 
          name.toLowerCase().includes(term)
        );
        
        // Search by element
        const elementMatch = bakugan.element.toLowerCase().includes(term);
        
        // Search by size
        const sizeMatch = bakugan.size.toLowerCase().includes(term);
        
        // Search by special properties
        const propertiesMatch = bakugan.specialProperties.toLowerCase().includes(term);
        
        return nameMatch || elementMatch || sizeMatch || propertiesMatch;
      });
    }
    
    // Filter by element
    if (elementFilter) {
      filtered = filtered.filter(bakugan => 
        bakugan.element === elementFilter
      );
    }
    
    // Filter by size
    if (sizeFilter) {
      filtered = filtered.filter(bakugan => 
        bakugan.size === sizeFilter
      );
    }
    
    setFilteredBakugans(filtered);
  }, [searchTerm, elementFilter, sizeFilter, bakugans]);

  // Handle click outside suggestions
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Reset all filters
  const resetFilters = () => {
    setSearchTerm('');
    setElementFilter('');
    setSizeFilter('');
    setShowSuggestions(false);
  };

  if (loading) {
    return (
      <div className="p-4 bg-gray-900/50 rounded-lg">
        <div className="animate-pulse">
          <div className="h-10 bg-gray-800 rounded mb-4"></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {[...Array(6)].map((_, index) => (
              <div key={index} className="h-24 bg-gray-800 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-900/30 border border-red-800/50 rounded-lg text-red-300">
        <p className="font-medium">Error loading Bakugan data</p>
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 bg-gray-900/50 p-4 rounded-lg border border-gray-800/50">
      <h3 className="text-lg font-medium text-blue-300 mb-2">Select Bakugan</h3>
      {/* Search and Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Name Search with Suggestions */}
        <div className="relative">
          <label htmlFor="nameSearch" className="block text-sm font-medium text-gray-300 mb-1">
            Search Bakugan
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              id="nameSearch"
              type="text"
              placeholder="Search by name, element, size..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (e.target.value.length > 0) {
                  setShowSuggestions(true);
                } else {
                  setShowSuggestions(false);
                }
              }}
              onFocus={() => searchTerm.length > 0 && setShowSuggestions(true)}
              className="w-full pl-10 pr-10 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
            />
            {searchTerm && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setShowSuggestions(false);
                }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-200"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          
          {/* Name Suggestions Dropdown */}
          {showSuggestions && nameSuggestions.length > 0 && (
            <div 
              ref={suggestionRef}
              className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg max-h-60 overflow-y-auto"
            >
              {nameSuggestions.map((name, idx) => (
                <div
                  key={idx}
                  className="px-4 py-2 hover:bg-gray-700 cursor-pointer text-gray-300"
                  onClick={() => {
                    setSearchTerm(name);
                    setShowSuggestions(false);
                  }}
                >
                  {name}
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Element Filter */}
        <div>
          <label htmlFor="elementFilter" className="block text-sm font-medium text-gray-300 mb-1">
            Element
          </label>
          <select
            id="elementFilter"
            value={elementFilter}
            onChange={(e) => setElementFilter(e.target.value)}
            className="w-full px-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
          >
            <option value="">All Elements</option>
            {elements.map((elem) => (
              <option key={elem.value} value={elem.value}>{elem.value}</option>
            ))}
          </select>
        </div>
        
        {/* Size Filter */}
        <div>
          <label htmlFor="sizeFilter" className="block text-sm font-medium text-gray-300 mb-1">
            Size
          </label>
          <select
            id="sizeFilter"
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            className="w-full px-3 py-2 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-white"
          >
            <option value="">All Sizes</option>
            <option value="B1">B1</option>
            <option value="B2">B2</option>
            <option value="B3">B3</option>
          </select>
        </div>
      </div>
      
      {/* Reset Filters Button */}
      <div className="flex justify-end">
        <button
          onClick={resetFilters}
          className="px-4 py-2 rounded-lg bg-red-600/30 text-red-300 border border-red-600/30 hover:bg-red-600/50 transition-colors text-sm"
        >
          Reset Filters
        </button>
      </div>
      
      {/* Bakugan Grid - Only show when there are search results */}
      {filteredBakugans.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 max-h-96 overflow-y-auto p-2">
          {filteredBakugans.map((bakugan) => (
            <div
              key={bakugan._id?.toString()}
              onClick={() => onSelect(bakugan)}
              className="p-3 bg-gray-800/70 border border-gray-700 rounded-lg hover:border-blue-500/50 cursor-pointer transition-all hover:shadow-[0_0_10px_rgba(59,130,246,0.3)]"
            >
              <div className="flex items-center space-x-3">
                {bakugan.imageUrl ? (
                  <img
                    src={bakugan.imageUrl}
                    alt={bakugan.names[0]}
                    className="w-16 h-16 object-contain rounded-md bg-gray-900 p-1"
                  />
                ) : (
                  <div className="w-16 h-16 bg-gray-900 rounded-md flex items-center justify-center text-gray-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <div>
                  <h3 className="font-medium text-white">{bakugan.names[0]}</h3>
                  <p className="text-sm text-gray-300">
                    {bakugan.element} | {bakugan.size} | {bakugan.specialProperties}
                  </p>
                  <p className="text-sm font-medium text-blue-300">
                    THB {bakugan.currentPrice?.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        searchTerm.trim() || elementFilter || sizeFilter ? (
          <div className="text-center py-8 bg-gray-800/50 rounded-lg">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-500 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-gray-300 font-medium">No Bakugan found matching your search.</p>
            <p className="text-gray-400 text-sm mt-1">Try a different search term or browse all Bakugan.</p>
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-400">Search for Bakugan by name, element, or size</p>
          </div>
        )
      )}
    </div>
  );
};

export default AuctionBakuganSelector;

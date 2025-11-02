'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import Image from 'next/image';

interface BlindBox {
  _id: string;
  title: string;
  description?: string;
  creatorName: string;
  totalValue: number;
  averageValue: number;
  pricePerSlot: number;
  slots: Array<{
    slotNumber: number;
    isPaid: boolean;
    username?: string;
  }>;
  bakuganItems: Array<{
    name: string;
    imageUrl: string;
    price: number;
    isRare: boolean;
  }>;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

export default function BlindBoxPage() {
  const { data: session } = useSession();
  const [blindBoxes, setBlindBoxes] = useState<BlindBox[]>([]);
  const [allBlindBoxes, setAllBlindBoxes] = useState<BlindBox[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const suggestionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchBlindBoxes();
  }, [statusFilter]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchBlindBoxes = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/blindbox?status=${statusFilter}`);
      const data = await response.json();
      
      if (data.success) {
        setAllBlindBoxes(data.blindBoxes);
        setBlindBoxes(data.blindBoxes);
      }
    } catch (error) {
      console.error('Error fetching blindboxes:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterBlindBoxes = useCallback(() => {
    let filtered = [...allBlindBoxes];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(box => 
        box.title.toLowerCase().includes(query) ||
        box.creatorName.toLowerCase().includes(query) ||
        box.description?.toLowerCase().includes(query)
      );
    }

    // Price filter
    const min = minPrice ? parseFloat(minPrice) : 0;
    const max = maxPrice ? parseFloat(maxPrice) : Infinity;
    
    if (minPrice || maxPrice) {
      filtered = filtered.filter(box => 
        box.pricePerSlot >= min && box.pricePerSlot <= max
      );
    }

    setBlindBoxes(filtered);
  }, [allBlindBoxes, searchQuery, minPrice, maxPrice]);

  useEffect(() => {
    filterBlindBoxes();
  }, [filterBlindBoxes]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    
    // Generate suggestions
    if (value.trim() && allBlindBoxes.length > 0) {
      const query = value.toLowerCase();
      const titleSuggestions = allBlindBoxes
        .filter(box => box.title.toLowerCase().includes(query))
        .map(box => box.title)
        .slice(0, 5);
      
      setSuggestions(titleSuggestions);
      setShowSuggestions(titleSuggestions.length > 0);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSuggestionClick = (title: string) => {
    setSearchQuery(title);
    setShowSuggestions(false);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const hasActiveFilters = searchQuery || minPrice || maxPrice;

  const getFilledSlotsCount = (slots: BlindBox['slots']) => {
    return slots.filter(s => s.isPaid).length;
  };

  const getRareCount = (bakuganItems: BlindBox['bakuganItems']) => {
    return bakuganItems.filter(b => b.isRare).length;
  };

  return (
    <div className="min-h-screen bg-gray-900 py-8">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">BlindBox</h1>
            <p className="text-gray-400">Choose 10 Bakugan and let people randomly draw slots!</p>
          </div>
          
          {session && (
            <Link
              href="/blindbox/create"
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:from-purple-500 hover:to-pink-500 transition-all duration-300"
            >
              + Create BlindBox
            </Link>
          )}
        </div>

        {/* Search and Filters */}
        <div className="bg-gradient-to-r from-gray-800/50 to-gray-700/30 backdrop-blur-sm rounded-xl border border-gray-700/50 p-4 mb-6">
          {/* Search Bar */}
          <div className="relative mb-4">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search by title or creator..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => searchQuery && suggestions.length > 0 && setShowSuggestions(true)}
              disabled={loading}
              className="w-full pl-10 pr-4 py-3 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
            />
            
            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div 
                ref={suggestionRef}
                className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg max-h-60 overflow-y-auto"
              >
                {suggestions.map((title, index) => (
                  <div
                    key={index}
                    className="px-4 py-2 hover:bg-gray-700 cursor-pointer text-gray-300 transition-colors"
                    onClick={() => handleSuggestionClick(title)}
                  >
                    {title}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Price Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Min Price per Slot (฿)
              </label>
              <input
                type="number"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                min="0"
                disabled={loading}
                className="w-full px-4 py-2 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Max Price per Slot (฿)
              </label>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="∞"
                min="0"
                disabled={loading}
                className="w-full px-4 py-2 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Active Filters Display */}
          {hasActiveFilters && (
            <div className="flex flex-wrap gap-2 items-center">
              {searchQuery && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-purple-600/20 text-purple-300 border border-purple-500/30">
                  Search: "{searchQuery}"
                  <button
                    onClick={() => setSearchQuery('')}
                    className="ml-2 hover:text-white"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              )}
              {minPrice && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-green-600/20 text-green-300 border border-green-500/30">
                  Min: ฿{minPrice}
                  <button
                    onClick={() => setMinPrice('')}
                    className="ml-2 hover:text-white"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              )}
              {maxPrice && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-blue-600/20 text-blue-300 border border-blue-500/30">
                  Max: ฿{maxPrice}
                  <button
                    onClick={() => setMaxPrice('')}
                    className="ml-2 hover:text-white"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              )}
              <button
                onClick={clearFilters}
                className="flex items-center space-x-1 px-3 py-1 text-gray-400 hover:text-white transition-colors duration-200"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span className="text-sm">Clear All</span>
              </button>
            </div>
          )}
        </div>

        {/* Status Filter */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              statusFilter === 'active'
                ? 'bg-green-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => setStatusFilter('completed')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              statusFilter === 'completed'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            Completed
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              statusFilter === 'all'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            All
          </button>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-gray-800 rounded-lg p-6 animate-pulse">
                <div className="h-6 bg-gray-700 rounded w-3/4 mb-4"></div>
                <div className="h-4 bg-gray-700 rounded w-1/2 mb-6"></div>
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {[1, 2, 3, 4, 5].map((j) => (
                    <div key={j} className="aspect-square bg-gray-700 rounded"></div>
                  ))}
                </div>
                <div className="h-10 bg-gray-700 rounded"></div>
              </div>
            ))}
          </div>
        ) : blindBoxes.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold text-gray-400 mb-2">
              {hasActiveFilters ? 'No BlindBox Found' : 'No BlindBox Available'}
            </h3>
            <p className="text-gray-500">
              {hasActiveFilters 
                ? 'Try adjusting your search or filters' 
                : statusFilter === 'active' 
                  ? 'No active BlindBox at the moment' 
                  : 'No BlindBox available'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="mt-4 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-500 transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {blindBoxes.map((box) => (
              <Link
                key={box._id}
                href={`/blindbox/${box._id}`}
                className="bg-gray-800 rounded-lg p-6 hover:bg-gray-750 transition-all duration-300 hover:scale-105 hover:shadow-xl border border-gray-700 hover:border-purple-500"
              >
                {/* Header */}
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-white mb-2">{box.title}</h3>
                  <p className="text-sm text-gray-400">
                    Created by: <span className="text-purple-400">{box.creatorName}</span>
                  </p>
                </div>

                {/* Bakugan Preview Grid */}
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {box.bakuganItems.slice(0, 5).map((bakugan, idx) => (
                    <div
                      key={idx}
                      className={`aspect-square rounded-lg overflow-hidden border-2 ${
                        bakugan.isRare ? 'border-yellow-500 shadow-lg shadow-yellow-500/50' : 'border-gray-600'
                      }`}
                      title={bakugan.name}
                    >
                      {bakugan.imageUrl ? (
                        <Image
                          src={bakugan.imageUrl}
                          alt={bakugan.name}
                          width={80}
                          height={80}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-700 flex items-center justify-center text-xs text-gray-500">
                          ?
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Info */}
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Price per Box:</span>
                    <span className="text-green-400 font-semibold">
                      ฿{box.pricePerSlot.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Rare Items:</span>
                    <span className="text-yellow-400 font-semibold">
                      {getRareCount(box.bakuganItems)} items
                    </span>
                  </div>
                </div>

                {/* Slots Progress */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Booked Slots:</span>
                    <span className="text-white font-semibold">
                      {getFilledSlotsCount(box.slots)}/10
                    </span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-2.5">
                    <div
                      className="bg-gradient-to-r from-purple-600 to-pink-600 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${(getFilledSlotsCount(box.slots) / 10) * 100}%` }}
                    ></div>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="flex justify-between items-center">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      box.status === 'active'
                        ? 'bg-green-900/50 text-green-400 border border-green-500'
                        : box.status === 'completed'
                        ? 'bg-blue-900/50 text-blue-400 border border-blue-500'
                        : 'bg-gray-900/50 text-gray-400 border border-gray-500'
                    }`}
                  >
                    {box.status === 'active' ? '🟢 Active' : box.status === 'completed' ? '✅ Completed' : '❌ Cancelled'}
                  </span>
                  
                  {box.status === 'completed' && (
                    <span className="text-xs text-purple-400">View Results →</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

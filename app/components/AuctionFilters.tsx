'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';

interface AuctionFiltersProps {
  onFiltersChange: (filters: AuctionFilters) => void;
  loading?: boolean;
}

export interface AuctionFilters {
  search: string;
  element: string;
  series: string;
  status: string;
}

const ELEMENTS = [
  { name: 'Pyrus', image: '/element/Pyrus.svg' },
  { name: 'Aquos', image: '/element/Aquos.webp' },
  { name: 'Subterra', image: '/element/Subterra.png' },
  { name: 'Haos', image: '/element/Haos.webp' },
  { name: 'Darkus', image: '/element/Darkus.webp' },
  { name: 'Ventus', image: '/element/ventus.png' }
];

const SERIES = [
  'Battle Brawlers Vol.1',
  'New Vestroia Vol.2', 
  'Gundalian Invaders Vol.3',
  'Mechtanium Surge Vol.4',
  'Bakutech'
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' }
];

const AuctionFilters: React.FC<AuctionFiltersProps> = ({ 
  onFiltersChange, 
  loading = false 
}) => {
  const [filters, setFilters] = useState<AuctionFilters>({
    search: '',
    element: '',
    series: '',
    status: ''
  });

  // Debounce search input with useCallback to prevent re-creation
  const debouncedOnFiltersChange = useCallback(
    (newFilters: AuctionFilters) => {
      const timeoutId = setTimeout(() => {
        onFiltersChange(newFilters);
      }, 300);
      return () => clearTimeout(timeoutId);
    },
    [onFiltersChange]
  );

  // Handle search separately to avoid debouncing other filters
  useEffect(() => {
    if (filters.search !== undefined) {
      const cleanup = debouncedOnFiltersChange(filters);
      return cleanup;
    } else {
      onFiltersChange(filters);
    }
  }, [filters, debouncedOnFiltersChange]);

  const handleFilterChange = (key: keyof AuctionFilters, value: string) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const clearFilters = () => {
    const clearedFilters = {
      search: '',
      element: '',
      series: '',
      status: ''
    };
    setFilters(clearedFilters);
    onFiltersChange(clearedFilters);
  };

  const hasActiveFilters = filters.search || filters.element || filters.series || filters.status;

  return (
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
          placeholder="Search by Bakugan name..."
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
          disabled={loading}
          className="w-full pl-10 pr-4 py-3 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
        />
      </div>

      {/* Clear Filters Button */}
      {hasActiveFilters && (
        <div className="flex justify-end mb-4">
          <button
            onClick={clearFilters}
            disabled={loading}
            className="flex items-center space-x-1 px-3 py-2 text-gray-400 hover:text-white transition-colors duration-200 disabled:opacity-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="text-sm">Clear All Filters</span>
          </button>
        </div>
      )}

      {/* Filter Options - Always Visible */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        {/* Element Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Element
          </label>
          <div className="relative">
            <select
              value={filters.element}
              onChange={(e) => handleFilterChange('element', e.target.value)}
              disabled={loading}
              className="w-full px-3 py-2 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
            >
              <option value="">All Elements</option>
              {ELEMENTS.map(element => (
                <option key={element.name} value={element.name}>
                  {element.name}
                </option>
              ))}
            </select>
            {filters.element && (
              <div className="absolute right-8 top-1/2 transform -translate-y-1/2 w-5 h-5">
                <Image
                  src={ELEMENTS.find(e => e.name === filters.element)?.image || ''}
                  alt={filters.element}
                  width={20}
                  height={20}
                  className="object-contain"
                />
              </div>
            )}
          </div>
        </div>

        {/* Series Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Series
          </label>
          <select
            value={filters.series}
            onChange={(e) => handleFilterChange('series', e.target.value)}
            disabled={loading}
            className="w-full px-3 py-2 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
          >
            <option value="">All Series</option>
            {SERIES.map(series => (
              <option key={series} value={series}>
                {series}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Status
          </label>
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            disabled={loading}
            className="w-full px-3 py-2 bg-gray-900/50 border border-gray-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 disabled:opacity-50"
          >
            {STATUS_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2">
          {filters.search && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-blue-600/20 text-blue-300 border border-blue-500/30">
              Search: "{filters.search}"
              <button
                onClick={() => handleFilterChange('search', '')}
                className="ml-2 hover:text-white"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {filters.element && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-green-600/20 text-green-300 border border-green-500/30">
              <div className="flex items-center space-x-1">
                <Image
                  src={ELEMENTS.find(e => e.name === filters.element)?.image || ''}
                  alt={filters.element}
                  width={16}
                  height={16}
                  className="object-contain"
                />
                <span>Element: {filters.element}</span>
              </div>
              <button
                onClick={() => handleFilterChange('element', '')}
                className="ml-2 hover:text-white"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {filters.series && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-purple-600/20 text-purple-300 border border-purple-500/30">
              Series: {filters.series}
              <button
                onClick={() => handleFilterChange('series', '')}
                className="ml-2 hover:text-white"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {filters.status && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-orange-600/20 text-orange-300 border border-orange-500/30">
              Status: {STATUS_OPTIONS.find(s => s.value === filters.status)?.label}
              <button
                onClick={() => handleFilterChange('status', '')}
                className="ml-2 hover:text-white"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default AuctionFilters;

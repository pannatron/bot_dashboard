'use client';

import { useState, useEffect, useCallback } from 'react';
import { PaginationInfo } from '../types/bakugan';

interface UsePaginatedDataProps {
  apiEndpoint: string;
  initialLimit?: number;
}

interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationInfo;
}

export function usePaginatedData<T>({ apiEndpoint, initialLimit = 10 }: UsePaginatedDataProps) {
  const [data, setData] = useState<T[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: initialLimit,
    pages: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (page: number = 1, limit: number = initialLimit) => {
    try {
      setLoading(true);
      setError(null);
      
      const url = new URL(apiEndpoint, window.location.origin);
      url.searchParams.set('page', page.toString());
      url.searchParams.set('limit', limit.toString());
      
      const response = await fetch(url.toString());
      
      if (!response.ok) {
        throw new Error(`Failed to fetch data: ${response.statusText}`);
      }
      
      const result: PaginatedResponse<T> = await response.json();
      
      setData(result.items);
      setPagination(result.pagination);
    } catch (err: any) {
      console.error('Error fetching paginated data:', err);
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, [apiEndpoint, initialLimit]);

  // Initial load
  useEffect(() => {
    fetchData(1, initialLimit);
  }, [fetchData]);

  const handlePageChange = useCallback((newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.pages) {
      fetchData(newPage, pagination.limit);
    }
  }, [fetchData, pagination.pages, pagination.limit]);

  const handleLimitChange = useCallback((newLimit: number) => {
    fetchData(1, newLimit);
  }, [fetchData]);

  const refreshData = useCallback(() => {
    fetchData(pagination.page, pagination.limit);
  }, [fetchData, pagination.page, pagination.limit]);

  const addItem = useCallback((item: T) => {
    setData(prevData => [item, ...prevData]);
    setPagination(prev => ({
      ...prev,
      total: prev.total + 1
    }));
  }, []);

  const removeItem = useCallback((predicate: (item: T) => boolean) => {
    setData(prevData => {
      const newData = prevData.filter(item => !predicate(item));
      const removedCount = prevData.length - newData.length;
      
      if (removedCount > 0) {
        setPagination(prev => ({
          ...prev,
          total: Math.max(0, prev.total - removedCount)
        }));
      }
      
      return newData;
    });
  }, []);

  const updateItem = useCallback((predicate: (item: T) => boolean, updater: (item: T) => T) => {
    setData(prevData => 
      prevData.map(item => predicate(item) ? updater(item) : item)
    );
  }, []);

  return {
    data,
    pagination,
    loading,
    error,
    handlePageChange,
    handleLimitChange,
    refreshData,
    addItem,
    removeItem,
    updateItem
  };
}

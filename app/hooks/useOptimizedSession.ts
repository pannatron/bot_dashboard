'use client';

import { useSession } from 'next-auth/react';
import { useMemo } from 'react';

export const useOptimizedSession = () => {
  const { data: session, status } = useSession();
  
  // Memoize user data to prevent unnecessary re-renders
  const user = useMemo(() => session?.user, [session?.user]);
  
  // Memoize loading state
  const isLoading = useMemo(() => status === "loading", [status]);
  
  // Memoize authenticated state
  const isAuthenticated = useMemo(() => !!user, [user]);
  
  return {
    user,
    session,
    status,
    isLoading,
    isAuthenticated
  };
};

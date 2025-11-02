'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import UserBalanceManagement from '@/app/components/UserBalanceManagement';

export default function UserBalancePage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return; // Still loading

    if (!session) {
      router.push('/auth/signin');
      return;
    }

    // Check if user is admin
    if (!session.user?.isAdmin) {
      router.push('/');
      return;
    }
  }, [session, status, router]);

  if (status === 'loading') {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!session || !session.user?.isAdmin) {
    return null;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8 xl:px-12">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-300 via-green-500 to-green-600 animate-gradient-x">
          จัดการเงินของผู้ใช้
        </h1>
        <button
          onClick={() => router.push('/admin')}
          className="px-4 py-2 rounded-lg bg-gray-600/30 text-gray-300 border border-gray-600/30 hover:bg-gray-600/50 transition-colors"
        >
          กลับไปหน้า Admin
        </button>
      </div>
      
      <UserBalanceManagement />
    </div>
  );
}

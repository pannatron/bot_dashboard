'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useUserBalance } from '../contexts/UserBalanceContext';
import { useOptimizedSession } from '../hooks/useOptimizedSession';
import ActiveAuctionsModal from './ActiveAuctionsModal';
import { useAblyOutbidNotifications } from '../hooks/useAblyOutbidNotifications';
import { hasFeatureAccess, getUpgradeMessage } from '../utils/subscription';

const Navigation = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoading: isSessionLoading } = useOptimizedSession();
  const { balance, loading: isBalanceLoading } = useUserBalance();
  
  // Only enable outbid notifications when user is logged in and on auction-related pages
  const shouldEnableNotifications = user && (
    pathname.includes('/auctions') || 
    pathname.includes('/portfolio') || 
    pathname.includes('/settings')
  );
  
  const { unreadCount } = useAblyOutbidNotifications({ enabled: shouldEnableNotifications });
  
  // Determine loading state - show loading only when session is loading or balance is loading for the first time
  const isLoading = isSessionLoading || (user && isBalanceLoading && balance === 0);
  
  // Use actual data when available, with fallbacks
  const displayName = user?.name;
  const displayBalance = balance;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isActiveAuctionsModalOpen, setIsActiveAuctionsModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const toggleUserDropdown = () => {
    setIsUserDropdownOpen(!isUserDropdownOpen);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const isActive = (path: string) => {
    return pathname === path;
  };

  return (
    <nav className="sticky top-0 z-50 bg-gray-900/95 border-b border-gray-800/50 shadow-md py-2">
      <div className="container mx-auto px-4">
        <div className="flex flex-wrap justify-between items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center" onClick={closeMenu}>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-300 via-blue-500 to-blue-600">
              Bakugan
            </span>
          </Link>
          
          {/* Desktop navigation */}
          <div className="hidden sm:flex sm:items-center sm:space-x-6 sm:justify-center">
            <Link 
              href="/" 
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isActive('/') 
                  ? 'text-blue-300 bg-blue-900/20' 
                  : 'text-gray-300 hover:text-blue-300 hover:bg-gray-800'
              }`}
            >
              Gallery
            </Link>
            <Link 
              href="/bakumania" 
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                pathname.includes('/bakumania') 
                  ? 'text-blue-300 bg-blue-900/20' 
                  : 'text-gray-300 hover:text-blue-300 hover:bg-gray-800'
              }`}
            >
              Bakugan List
            </Link>
             
              <Link 
                href="/pricing" 
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname.includes('/pricing') 
                    ? 'text-green-300 bg-green-900/20' 
                    : 'text-gray-300 hover:text-green-300 hover:bg-gray-800'
                }`}
              >
                Pricing
              </Link>
            
            {user && user.kycStatus === 'approved' && (
              <>
                <Link 
                  href="/auctions" 
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    pathname.includes('/auctions') 
                      ? 'text-amber-300 bg-amber-900/20' 
                      : 'text-gray-300 hover:text-amber-300 hover:bg-gray-800'
                  }`}
                >
                  Auctions
                </Link>
                <Link 
                  href="/blindbox" 
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    pathname.includes('/blindbox') 
                      ? 'text-purple-300 bg-purple-900/20' 
                      : 'text-gray-300 hover:text-purple-300 hover:bg-gray-800'
                  }`}
                >
                  BlindBox
                </Link>

              </>
            )}
            {user?.isAdmin && (
              <Link 
                href="/admin" 
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname.includes('/admin') 
                    ? 'text-purple-300 bg-purple-900/20' 
                    : 'text-gray-300 hover:text-purple-300 hover:bg-gray-800'
                }`}
              >
                Admin
              </Link>
            )}
            
            {/* Auth buttons */}
            <div className="ml-4 flex items-center gap-3">
              {isLoading ? (
                <div className="flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-4 py-2 rounded-lg border border-blue-700/50 backdrop-blur-sm">
                  <div className="w-24 h-4 bg-blue-300/20 rounded animate-pulse"></div>
                </div>
              ) : user ? (
                <>
                  <div className="relative" ref={dropdownRef}>
                    <div 
                      className="flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-4 py-2 rounded-lg border border-blue-700/50 backdrop-blur-sm hover:from-blue-900/40 hover:to-blue-800/40 transition-all duration-200 cursor-pointer"
                      onClick={toggleUserDropdown}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-blue-400 flex items-center">
                          {displayName}
                          {user.isAdmin && (
                            <svg 
                              className="ml-1.5 w-3 h-3 text-purple-400" 
                              fill="currentColor" 
                              viewBox="0 0 20 20"
                            >
                              <path fillRule="evenodd" d="M9.504 1.132a1 1 0 01.992 0l1.75 1a1 1 0 11-.992 1.736L10 3.152l-1.254.716a1 1 0 11-.992-1.736l1.75-1zM5.618 4.504a1 1 0 01-.372 1.364L5.016 6l.23.132a1 1 0 11-.992 1.736L3 7.723V8a1 1 0 01-2 0V6a.996.996 0 01.52-.878l1.734-.99a1 1 0 011.364.372zm8.764 0a1 1 0 011.364-.372l1.734.99A.996.996 0 0118 6v2a1 1 0 11-2 0v-.277l-1.254.145a1 1 0 11-.992-1.736L14.984 6l-.23-.132a1 1 0 01-.372-1.364zm-7 4a1 1 0 011.364-.372L10 8.848l1.254-.716a1 1 0 11.992 1.736L11 10.723V12a1 1 0 11-2 0v-1.277l-1.246-.855a1 1 0 01-.372-1.364zM3 11a1 1 0 011 1v1.277l1.246.855a1 1 0 11-.992 1.736l-1.75-1A1 1 0 012 14v-2a1 1 0 011-1zm14 0a1 1 0 011 1v2a1 1 0 01-.504.868l-1.75 1a1 1 0 11-.992-1.736L16 13.277V12a1 1 0 011-1zm-9.618 5.504a1 1 0 011.364-.372l.254.145V16a1 1 0 112 0v.277l.254-.145a1 1 0 11.992 1.736l-1.735.992a.995.995 0 01-1.022 0l-1.735-.992a1 1 0 01-.372-1.364z" clipRule="evenodd" />
                            </svg>
                          )}
                        </span>
                        
                        {/* Balance display */}
                        {(displayBalance !== null && displayBalance !== undefined) && (
                          <>
                            <div className="w-px h-4 bg-blue-600/50"></div>
                            <span className="text-sm font-semibold text-blue-300">
                              ฿{displayBalance?.toLocaleString() || '0'}
                            </span>
                          </>
                        )}
                        
                        <svg 
                          className={`ml-1 h-4 w-4 text-gray-400 transition-transform duration-200 ${isUserDropdownOpen ? 'rotate-180' : ''}`} 
                          fill="none" 
                          viewBox="0 0 24 24" 
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                    
                    {/* User dropdown menu */}
                  {isUserDropdownOpen && (
                    <div className="relative mt-2 w-48 rounded-md shadow-lg bg-gray-800 ring-1 ring-black ring-opacity-5 z-50">
                      <div className="py-1" role="menu" aria-orientation="vertical">
                        <Link 
                          href="/settings" 
                          className={`block px-4 py-2 text-sm ${
                            pathname.includes('/settings') 
                              ? 'text-blue-300 bg-blue-900/20' 
                              : 'text-gray-300 hover:text-blue-300 hover:bg-gray-700'
                          }`}
                          onClick={() => setIsUserDropdownOpen(false)}
                        >
                          Settings
                        </Link>
                        <Link 
                          href="/settings?tab=bank&action=topup" 
                          className={`block px-4 py-2 text-sm ${
                            pathname.includes('/settings') && searchParams?.get('action') === 'topup'
                              ? 'text-green-300 bg-green-900/20' 
                              : 'text-gray-300 hover:text-green-300 hover:bg-gray-700'
                          }`}
                          onClick={() => setIsUserDropdownOpen(false)}
                        >
                          Top Up
                        </Link>
                        {hasFeatureAccess(user?.subscriptionPlan, 'portfolio') ? (
                          <Link 
                            href="/portfolio" 
                            className={`block px-4 py-2 text-sm ${
                              pathname.includes('/portfolio')
                                ? 'text-green-300 bg-green-900/20' 
                                : 'text-gray-300 hover:text-green-300 hover:bg-gray-700'
                            }`}
                            onClick={() => setIsUserDropdownOpen(false)}
                          >
                            Portfolio
                          </Link>
                        ) : (
                          <div 
                            className="block px-4 py-2 text-sm text-gray-500 cursor-not-allowed relative group"
                            title={getUpgradeMessage('Portfolio')}
                          >
                            <span className="flex items-center gap-2">
                              Portfolio
                              <svg className="w-3 h-3 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                              </svg>
                            </span>
                            <div className="absolute right-0 top-full mt-1 px-2 py-1 bg-gray-900 text-xs text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 min-w-max">
                              {getUpgradeMessage('Portfolio')}
                            </div>
                          </div>
                        )}
                        <Link 
                          href="/orders" 
                          className={`block px-4 py-2 text-sm ${
                            pathname.includes('/orders')
                              ? 'text-green-300 bg-green-900/20' 
                              : 'text-gray-300 hover:text-green-300 hover:bg-gray-700'
                          }`}
                          onClick={() => setIsUserDropdownOpen(false)}
                        >
                          Orders
                        </Link>
                        <div className="border-t border-gray-700 my-1"></div>
                        <button
                          onClick={() => {
                            // Clear cached data from localStorage on logout
                            if (typeof window !== 'undefined') {
                              localStorage.removeItem('cachedUserName');
                              localStorage.removeItem('cachedBalance');
                            }
                            signOut({ callbackUrl: '/' });
                          }}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-300 hover:text-red-300 hover:bg-gray-700"
                          role="menuitem"
                        >
                          Logout
                        </button>
                      </div>
                    </div>
                    )}
                  </div>
                  
                  {/* Bell Notification Icon - Outside user balance */}
                  <button
                    onClick={() => setIsActiveAuctionsModalOpen(true)}
                    className={`relative p-2 rounded-lg transition-all duration-300 flex items-center justify-center ${unreadCount > 0 
                      ? 'text-red-300 bg-red-900/30 border border-red-500/50 shadow-lg shadow-red-500/20 animate-pulse hover:bg-red-900/40' 
                      : 'text-gray-400 hover:text-orange-300 hover:bg-gray-800'
                    }`}
                    title={unreadCount > 0 ? `You have ${unreadCount} outbid notification${unreadCount > 1 ? 's' : ''}` : "View active auctions"}
                  >
                    {/* Bell Icon */}
                    <svg 
                      className={`w-5 h-5 ${unreadCount > 0 ? 'text-red-400' : ''}`} 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    
                    {/* Red notification badge */}
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-bounce">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>
                </>
              ) : (
                <Link
                  href="/auth/signin"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white text-sm font-medium hover:from-blue-500 hover:to-blue-400 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
          
          {/* Mobile menu button */}
          <button
            onClick={toggleMenu}
            className="sm:hidden p-2 text-gray-400 hover:text-white transition-colors"
            aria-expanded="false"
            aria-label="Toggle menu"
          >
            <span className="sr-only">Open main menu</span>
            {isMenuOpen ? (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile menu, show/hide based on menu state */}
        <div className={`sm:hidden ${isMenuOpen ? 'block' : 'hidden'} mt-2`}>
          <div className="flex flex-col space-y-2">
            <Link 
              href="/" 
              className={`block px-3 py-2 rounded-md text-base font-medium ${
                isActive('/') 
                  ? 'text-blue-300 bg-blue-900/20' 
                  : 'text-gray-300 hover:text-blue-300 hover:bg-gray-800'
              }`}
              onClick={closeMenu}
            >
              Gallery
            </Link>
            <Link 
              href="/bakumania" 
              className={`block px-3 py-2 rounded-md text-base font-medium ${
                pathname.includes('/bakumania') 
                  ? 'text-blue-300 bg-blue-900/20' 
                  : 'text-gray-300 hover:text-blue-300 hover:bg-gray-800'
              }`}
              onClick={closeMenu}
            >
              Bakugan List
            </Link>
            {user && (
              <Link 
                href="/pricing" 
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  pathname.includes('/pricing') 
                    ? 'text-green-300 bg-green-900/20' 
                    : 'text-gray-300 hover:text-green-300 hover:bg-gray-800'
                }`}
                onClick={closeMenu}
              >
                Pricing
              </Link>
            )}
            {user && user.kycStatus === 'approved' && (
              <>
                <Link 
                  href="/auctions" 
                  className={`block px-3 py-2 rounded-md text-base font-medium ${
                    pathname.includes('/auctions') 
                      ? 'text-amber-300 bg-amber-900/20' 
                      : 'text-gray-300 hover:text-amber-300 hover:bg-gray-800'
                  }`}
                  onClick={closeMenu}
                >
                  Auctions
                </Link>
                <Link 
                  href="/blindbox" 
                  className={`block px-3 py-2 rounded-md text-base font-medium ${
                    pathname.includes('/blindbox') 
                      ? 'text-purple-300 bg-purple-900/20' 
                      : 'text-gray-300 hover:text-purple-300 hover:bg-gray-800'
                  }`}
                  onClick={closeMenu}
                >
                  BlindBox
                </Link>
                
                {/* Mobile Bell Notification Button with Alert */}
                <button
                  onClick={() => {
                    setIsActiveAuctionsModalOpen(true);
                    closeMenu();
                  }}
                  className={`relative block w-full text-left px-3 py-2 rounded-md text-base font-medium transition-all duration-300 ${
                    unreadCount > 0 
                      ? 'text-red-300 bg-red-900/30 border border-red-500/50' 
                      : 'text-gray-300 hover:text-orange-300 hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <svg 
                      className={`w-4 h-4 ${unreadCount > 0 ? 'text-red-400' : ''}`} 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    Notifications
                    {unreadCount > 0 && (
                      <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full ml-auto">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              </>
            )}
            {user?.isAdmin && (
              <Link 
                href="/admin" 
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  pathname.includes('/admin') 
                    ? 'text-purple-300 bg-purple-900/20' 
                    : 'text-gray-300 hover:text-purple-300 hover:bg-gray-800'
                }`}
                onClick={closeMenu}
              >
                Admin
              </Link>
            )}
            
            {/* Mobile auth buttons */}
            <div className="mt-2 pt-2 border-t border-gray-700">
              {isLoading ? (
                <div className="px-3 py-2">
                  <div className="flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-4 py-2 rounded-lg border border-blue-700/50 backdrop-blur-sm">
                    <div className="w-32 h-4 bg-blue-300/20 rounded animate-pulse"></div>
                  </div>
                </div>
              ) : user ? (
                <>
                  <div className="px-3 py-2">
                    <div className="flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-4 py-2 rounded-lg border border-blue-700/50 backdrop-blur-sm">
                      <span className="text-sm font-medium text-blue-400 flex items-center">
                        {displayName}
                        {user.isAdmin && (
                          <svg 
                            className="ml-1.5 w-3 h-3 text-purple-400" 
                            fill="currentColor" 
                            viewBox="0 0 20 20"
                          >
                            <path fillRule="evenodd" d="M9.504 1.132a1 1 0 01.992 0l1.75 1a1 1 0 11-.992 1.736L10 3.152l-1.254.716a1 1 0 11-.992-1.736l1.75-1zM5.618 4.504a1 1 0 01-.372 1.364L5.016 6l.23.132a1 1 0 11-.992 1.736L3 7.723V8a1 1 0 01-2 0V6a.996.996 0 01.52-.878l1.734-.99a1 1 0 011.364.372zm8.764 0a1 1 0 011.364-.372l1.734.99A.996.996 0 0118 6v2a1 1 0 11-2 0v-.277l-1.254.145a1 1 0 11-.992-1.736L14.984 6l-.23-.132a1 1 0 01-.372-1.364zm-7 4a1 1 0 011.364-.372L10 8.848l1.254-.716a1 1 0 11.992 1.736L11 10.723V12a1 1 0 11-2 0v-1.277l-1.246-.855a1 1 0 01-.372-1.364zM3 11a1 1 0 011 1v1.277l1.246.855a1 1 0 11-.992 1.736l-1.75-1A1 1 0 012 14v-2a1 1 0 011-1zm14 0a1 1 0 011 1v2a1 1 0 01-.504.868l-1.75 1a1 1 0 11-.992-1.736L16 13.277V12a1 1 0 011-1zm-9.618 5.504a1 1 0 011.364-.372l.254.145V16a1 1 0 112 0v.277l.254-.145a1 1 0 11.992 1.736l-1.735.992a.995.995 0 01-1.022 0l-1.735-.992a1 1 0 01-.372-1.364z" clipRule="evenodd" />
                          </svg>
                        )}
                      </span>
                      
                      {/* Mobile Balance display */}
                      {(displayBalance !== null && displayBalance !== undefined) && (
                        <>
                          <div className="w-px h-4 bg-blue-600/50 mx-3"></div>
                          <span className="text-sm font-semibold text-blue-300">
                            ฿{displayBalance?.toLocaleString() || '0'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  
                  <Link 
                    href="/settings" 
                    className={`block px-3 py-2 text-base font-medium ${
                      pathname.includes('/settings') 
                        ? 'text-blue-300 bg-blue-900/20' 
                        : 'text-gray-300 hover:text-blue-300 hover:bg-gray-800'
                    }`}
                    onClick={closeMenu}
                  >
                    Settings
                  </Link>
                  
                  {hasFeatureAccess(user?.subscriptionPlan, 'portfolio') ? (
                    <Link 
                      href="/portfolio" 
                      className={`block px-3 py-2 text-base font-medium ${
                        pathname.includes('/portfolio')
                          ? 'text-green-300 bg-green-900/20' 
                          : 'text-gray-300 hover:text-green-300 hover:bg-gray-800'
                      }`}
                      onClick={closeMenu}
                    >
                      Portfolio
                    </Link>
                  ) : (
                    <div 
                      className="block px-3 py-2 text-base font-medium text-gray-500 cursor-not-allowed"
                      title={getUpgradeMessage('Portfolio')}
                    >
                      <span className="flex items-center gap-2">
                        Portfolio
                        <svg className="w-3 h-3 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                        </svg>
                      </span>
                    </div>
                  )}
                  
                  <Link 
                    href="/orders" 
                    className={`block px-3 py-2 text-base font-medium ${
                      pathname.includes('/orders')
                        ? 'text-green-300 bg-green-900/20' 
                        : 'text-gray-300 hover:text-green-300 hover:bg-gray-800'
                    }`}
                    onClick={closeMenu}
                  >
                    Orders
                  </Link>
                  
                  <div className="border-t border-gray-700 my-1"></div>
                  
                  <button
                    onClick={() => {
                      // Clear cached data from localStorage on logout
                      if (typeof window !== 'undefined') {
                        localStorage.removeItem('cachedUserName');
                        localStorage.removeItem('cachedBalance');
                      }
                      signOut({ callbackUrl: '/' });
                    }}
                    className="w-full text-left px-3 py-2 text-base font-medium text-gray-300 hover:text-red-300 hover:bg-gray-800"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  href="/auth/signin"
                  className="block px-3 py-2 text-base font-medium text-gray-300 hover:text-blue-300 hover:bg-gray-800"
                  onClick={closeMenu}
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Active Auctions Modal */}
      <ActiveAuctionsModal
        isOpen={isActiveAuctionsModalOpen}
        onClose={() => setIsActiveAuctionsModalOpen(false)}
      />
    </nav>
  );
};

export default Navigation;

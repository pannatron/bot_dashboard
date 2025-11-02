  'use client';

  import { useRef, useEffect, useState } from 'react';
  import Link from 'next/link';
  import { usePathname, useSearchParams } from 'next/navigation';
  import { signOut } from 'next-auth/react';
  import { useUserBalance } from '../contexts/UserBalanceContext';
  import { useOptimizedSession } from '../hooks/useOptimizedSession';
  import { useSidebar } from '../contexts/SidebarContext';
  import ActiveAuctionsModal from './ActiveAuctionsModal';
  import { useAblyOutbidNotifications } from '../hooks/useAblyOutbidNotifications';
  import { hasFeatureAccess, getUpgradeMessage } from '../utils/subscription';

  const Sidebar = () => {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user, isLoading: isSessionLoading } = useOptimizedSession();
    const { balance, loading: isBalanceLoading } = useUserBalance();
    const { isSidebarOpen, toggleSidebar, isMobile, isHovered, setIsHovered } = useSidebar();
    
    const shouldEnableNotifications = user && (
      pathname.includes('/auctions') || 
      pathname.includes('/portfolio') || 
      pathname.includes('/settings')
    );
    
    const { unreadCount } = useAblyOutbidNotifications({ enabled: shouldEnableNotifications });
    
    const isLoading = isSessionLoading || (user && isBalanceLoading && balance === 0);
    const displayName = user?.name;
    const displayBalance = balance;
    const displayImage = user?.image;
    
    const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
    const [isActiveAuctionsModalOpen, setIsActiveAuctionsModalOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const toggleUserDropdown = () => {
      setIsUserDropdownOpen(!isUserDropdownOpen);
    };

    const isExpanded = isSidebarOpen || isHovered;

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

    // Close dropdown when sidebar collapses
    useEffect(() => {
      if (!isExpanded && isUserDropdownOpen) {
        setIsUserDropdownOpen(false);
      }
    }, [isExpanded, isUserDropdownOpen]);

    const isActive = (path: string) => {
      return pathname === path;
    };

    const NavLink = ({ href, icon, label, isSpecial = false, colorClass = 'blue' }: { href: string; icon: React.ReactNode; label: string; isSpecial?: boolean; colorClass?: string }) => {
      const active = pathname === href || (href !== '/' && pathname.includes(href));
      const colors = {
        blue: { active: 'text-blue-300 bg-blue-900/20', hover: 'hover:text-blue-300 hover:bg-gray-800' },
        green: { active: 'text-green-300 bg-green-900/20', hover: 'hover:text-green-300 hover:bg-gray-800' },
        amber: { active: 'text-amber-300 bg-amber-900/20', hover: 'hover:text-amber-300 hover:bg-gray-800' },
        purple: { active: 'text-purple-300 bg-purple-900/20', hover: 'hover:text-purple-300 hover:bg-gray-800' },
        red: { active: 'text-red-300 bg-red-900/20', hover: 'hover:text-red-300 hover:bg-gray-800' }
      };
      const color = colors[colorClass as keyof typeof colors] || colors.blue;

      return (
        <Link 
          href={href}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
            active ? color.active : `text-gray-300 ${color.hover}`
          } ${!isExpanded && 'justify-center'}`}
          title={!isExpanded ? label : undefined}
        >
          <span className="flex-shrink-0">{icon}</span>
          {isExpanded && (
            <span className="text-sm font-medium whitespace-nowrap opacity-0 animate-fadeIn">
              {label}
            </span>
          )}
        </Link>
      );
    };

    return (
      <>
        {/* Overlay for mobile */}
        {isMobile && isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={toggleSidebar}
          />
        )}

        {/* Sidebar - with hover to expand */}
        <aside
          onMouseEnter={() => !isMobile && setIsHovered(true)}
          onMouseLeave={() => !isMobile && setIsHovered(false)}
          className={`fixed left-0 top-0 h-screen bg-gray-900/95 border-r border-gray-800/50 shadow-xl z-50 transition-all duration-300 ${
            isMobile 
              ? (isSidebarOpen ? 'w-64' : '-translate-x-full w-64')
              : (isSidebarOpen || isHovered ? 'w-64' : 'w-20')
          }`}
        >

          <div className="flex flex-col h-full">
            {/* Header with User Info */}
            <div className="border-b border-gray-800/50 p-4">

              {isLoading ? (
                <div className={`flex items-center ${isExpanded ? 'justify-start' : 'justify-center'}`}>
                  <div className={`bg-gradient-to-r from-blue-900/30 to-blue-800/30 px-4 py-3 rounded-lg border border-blue-700/50 ${isExpanded ? 'w-full' : 'w-12 h-12'}`}>
                    <div className="animate-pulse bg-blue-300/20 rounded h-4 w-full"></div>
                  </div>
                </div>
              ) : user ? (
                <>
                  <div className="relative" ref={dropdownRef}>
                    {user.kycStatus === 'approved' ? (
                      <div className={`kyc-verified-border ${!isExpanded ? 'rounded-full' : ''}`}>
                        <div 
                          className={`kyc-verified-inner backdrop-blur-sm hover:brightness-110 transition-all duration-200 cursor-pointer ${
                            !isExpanded ? 'justify-center rounded-full' : ''
                          }`}
                          onClick={() => {
                            if (!isExpanded) {
                              toggleSidebar();
                            } else {
                              toggleUserDropdown();
                            }
                          }}
                        >
                          {isExpanded ? (
                            <div className="flex items-center gap-3 w-full px-4 py-3">
                              {/* Profile Image */}
                              <div className="flex-shrink-0">
                                <div className="w-10 h-10 rounded-full bg-transparent border-2 border-gray-800 flex items-center justify-center overflow-hidden">
                                  {displayImage ? (
                                    <img 
                                      src={displayImage} 
                                      alt="Profile" 
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-white font-semibold text-sm">
                                      {displayName?.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <span className="text-sm font-medium text-blue-400 flex items-center">
                                  {displayName}
                                  {user.isAdmin && (
                                    <svg className="ml-1.5 w-3 h-3 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M9.504 1.132a1 1 0 01.992 0l1.75 1a1 1 0 11-.992 1.736L10 3.152l-1.254.716a1 1 0 11-.992-1.736l1.75-1zM5.618 4.504a1 1 0 01-.372 1.364L5.016 6l.23.132a1 1 0 11-.992 1.736L3 7.723V8a1 1 0 01-2 0V6a.996.996 0 01.52-.878l1.734-.99a1 1 0 011.364.372zm8.764 0a1 1 0 011.364-.372l1.734.99A.996.996 0 0118 6v2a1 1 0 11-2 0v-.277l-1.254.145a1 1 0 11-.992-1.736L14.984 6l-.23-.132a1 1 0 01-.372-1.364zm-7 4a1 1 0 011.364-.372L10 8.848l1.254-.716a1 1 0 11.992 1.736L11 10.723V12a1 1 0 11-2 0v-1.277l-1.246-.855a1 1 0 01-.372-1.364zM3 11a1 1 0 011 1v1.277l1.246.855a1 1 0 11-.992 1.736l-1.75-1A1 1 0 012 14v-2a1 1 0 011-1zm14 0a1 1 0 011 1v2a1 1 0 01-.504.868l-1.75 1a1 1 0 11-.992-1.736L16 13.277V12a1 1 0 011-1zm-9.618 5.504a1 1 0 011.364-.372l.254.145V16a1 1 0 112 0v.277l.254-.145a1 1 0 11.992 1.736l-1.735.992a.995.995 0 01-1.022 0l-1.735-.992a1 1 0 01-.372-1.364z" clipRule="evenodd" />
                                    </svg>
                                  )}
                                </span>
                                {displayBalance !== null && displayBalance !== undefined && (
                                  <span className="text-xs font-semibold text-blue-300 block mt-1">
                                    ฿{displayBalance?.toLocaleString() || '0'}
                                  </span>
                                )}
                              </div>
                              <svg 
                                className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${isUserDropdownOpen ? 'rotate-180' : ''}`} 
                                fill="none" 
                                viewBox="0 0 24 24" 
                                stroke="currentColor"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                              </svg>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center">
                              <div className="w-10 h-10 rounded-full bg-transparent border-2 border-gray-800 flex items-center justify-center overflow-hidden">
                                {displayImage ? (
                                  <img 
                                    src={displayImage} 
                                    alt="Profile" 
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-white font-semibold text-sm">
                                    {displayName?.charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div 
                        className={`flex items-center bg-gradient-to-r from-blue-900/30 to-blue-800/30 backdrop-blur-sm hover:from-blue-900/40 hover:to-blue-800/40 transition-all duration-200 cursor-pointer ${
                          !isExpanded ? 'justify-center rounded-full w-14 h-14' : 'px-4 py-3 rounded-lg border border-blue-700/50'
                        }`}
                        onClick={() => {
                          if (!isExpanded) {
                            toggleSidebar();
                          } else {
                            toggleUserDropdown();
                          }
                        }}
                      >
                        {isExpanded ? (
                          <div className="flex items-center gap-3 w-full">
                            {/* Profile Image */}
                            <div className="flex-shrink-0">
                              <div className="w-10 h-10 rounded-full bg-transparent border-2 border-gray-700 flex items-center justify-center overflow-hidden">
                                {displayImage ? (
                                  <img 
                                    src={displayImage} 
                                    alt="Profile" 
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-white font-semibold text-sm">
                                    {displayName?.charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-blue-400 flex items-center">
                                {displayName}
                                {user.isAdmin && (
                                  <svg className="ml-1.5 w-3 h-3 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M9.504 1.132a1 1 0 01.992 0l1.75 1a1 1 0 11-.992 1.736L10 3.152l-1.254.716a1 1 0 11-.992-1.736l1.75-1zM5.618 4.504a1 1 0 01-.372 1.364L5.016 6l.23.132a1 1 0 11-.992 1.736L3 7.723V8a1 1 0 01-2 0V6a.996.996 0 01.52-.878l1.734-.99a1 1 0 011.364.372zm8.764 0a1 1 0 011.364-.372l1.734.99A.996.996 0 0118 6v2a1 1 0 11-2 0v-.277l-1.254.145a1 1 0 11-.992-1.736L14.984 6l-.23-.132a1 1 0 01-.372-1.364zm-7 4a1 1 0 011.364-.372L10 8.848l1.254-.716a1 1 0 11.992 1.736L11 10.723V12a1 1 0 11-2 0v-1.277l-1.246-.855a1 1 0 01-.372-1.364zM3 11a1 1 0 011 1v1.277l1.246.855a1 1 0 11-.992 1.736l-1.75-1A1 1 0 012 14v-2a1 1 0 011-1zm14 0a1 1 0 011 1v2a1 1 0 01-.504.868l-1.75 1a1 1 0 11-.992-1.736L16 13.277V12a1 1 0 011-1zm-9.618 5.504a1 1 0 011.364-.372l.254.145V16a1 1 0 112 0v.277l.254-.145a1 1 0 11.992 1.736l-1.735.992a.995.995 0 01-1.022 0l-1.735-.992a1 1 0 01-.372-1.364z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </span>
                              {displayBalance !== null && displayBalance !== undefined && (
                                <span className="text-xs font-semibold text-blue-300 block mt-1">
                                  ฿{displayBalance?.toLocaleString() || '0'}
                                </span>
                              )}
                            </div>
                            <svg 
                              className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${isUserDropdownOpen ? 'rotate-180' : ''}`} 
                              fill="none" 
                              viewBox="0 0 24 24" 
                              stroke="currentColor"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center p-2">
                            <div className="w-10 h-10 rounded-full bg-transparent border-2 border-gray-700 flex items-center justify-center overflow-hidden">
                              {displayImage ? (
                                <img 
                                  src={displayImage} 
                                  alt="Profile" 
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-white font-semibold text-sm">
                                  {displayName?.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isUserDropdownOpen && (
                      <div className="mt-2 w-full rounded-md shadow-lg bg-gray-800 ring-1 ring-black ring-opacity-5">
                        <div className="py-1">
                          <Link 
                            href="/settings" 
                            className="block px-4 py-2 text-sm text-gray-300 hover:text-blue-300 hover:bg-gray-700"
                            onClick={() => setIsUserDropdownOpen(false)}
                          >
                            Settings
                          </Link>
                          <Link 
                            href="/settings?tab=bank&action=topup" 
                            className="block px-4 py-2 text-sm text-gray-300 hover:text-green-300 hover:bg-gray-700"
                            onClick={() => setIsUserDropdownOpen(false)}
                          >
                            Top Up
                          </Link>
                          {hasFeatureAccess(user?.subscriptionPlan, 'portfolio') ? (
                            <Link 
                              href="/portfolio" 
                              className="block px-4 py-2 text-sm text-gray-300 hover:text-green-300 hover:bg-gray-700"
                              onClick={() => setIsUserDropdownOpen(false)}
                            >
                              Portfolio
                            </Link>
                          ) : (
                            <div className="block px-4 py-2 text-sm text-gray-500 cursor-not-allowed">
                              Portfolio 🔒
                            </div>
                          )}
                          <Link 
                            href="/orders" 
                            className="block px-4 py-2 text-sm text-gray-300 hover:text-green-300 hover:bg-gray-700"
                            onClick={() => setIsUserDropdownOpen(false)}
                          >
                            Orders
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <Link
                  href="/auth/signin"
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white text-sm font-medium hover:from-blue-500 hover:to-blue-400 transition-all duration-300 ${
                    !isExpanded && 'justify-center'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                  {isExpanded && <span className="opacity-0 animate-fadeIn">Sign In</span>}
                </Link>
              )}
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 overflow-y-auto p-4 space-y-2">
              <NavLink
                href="/"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
                label="Gallery"
              />
              
              <NavLink
                href="/bakumania"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                }
                label="Bakugan List"
              />
              
              <NavLink
                href="/pricing"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
                label="Pricing"
                colorClass="green"
              />

              {user && user.kycStatus === 'approved' && (
                <>
                  <NavLink
                    href="/auctions"
                    icon={
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                      </svg>
                    }
                    label="Auctions"
                    colorClass="amber"
                  />
                  
                  <NavLink
                    href="/blindbox"
                    icon={
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    }
                    label="BlindBox"
                    colorClass="purple"
                  />
                </>
              )}

              {user?.isAdmin && (
                <NavLink
                  href="/admin"
                  icon={
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  }
                  label="Admin"
                  colorClass="purple"
                />
              )}
            </nav>

            {/* Bottom Section - Notification and Logout */}
            {user && user.kycStatus === 'approved' && (
              <div className="border-t border-gray-800/50 p-4 space-y-2">
                {/* Notification Bell */}
                <button
                  onClick={() => setIsActiveAuctionsModalOpen(true)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 w-full ${
                    unreadCount > 0 
                      ? 'text-red-300 bg-red-900/30 border border-red-500/50 shadow-lg shadow-red-500/20' 
                      : 'text-gray-300 hover:text-orange-300 hover:bg-gray-800'
                  } ${!isExpanded && 'justify-center'}`}
                  title={unreadCount > 0 ? `มีการแจ้งเตือนการแซง ${unreadCount} รายการ` : "ดูการประมูลที่กำลังดำเนินการ"}
                >
                  <div className="flex-shrink-0 relative">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </div>
                  {isExpanded && <span className="text-sm font-medium whitespace-nowrap opacity-0 animate-fadeIn">Notification</span>}
                </button>

                {/* Logout Button */}
                <button
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      localStorage.removeItem('cachedUserName');
                      localStorage.removeItem('cachedBalance');
                    }
                    signOut({ callbackUrl: '/' });
                  }}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 w-full text-gray-300 hover:text-red-300 hover:bg-gray-800 ${
                    !isExpanded && 'justify-center'
                  }`}
                  title={!isExpanded ? "Logout" : undefined}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  {isExpanded && <span className="text-sm font-medium whitespace-nowrap opacity-0 animate-fadeIn">Logout</span>}
                </button>
              </div>
            )}
          </div>
        </aside>

        
        {/* Mobile menu button */}
        {isMobile && !isSidebarOpen && (
          <button
            onClick={toggleSidebar}
            className="fixed left-4 top-4 z-50 p-3 rounded-full bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 border border-gray-700/50 shadow-xl"
          >
            <svg className="w-6 h-6 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}

        <ActiveAuctionsModal
          isOpen={isActiveAuctionsModalOpen}
          onClose={() => setIsActiveAuctionsModalOpen(false)}
        />
      </>
    );
  };

  export default Sidebar;

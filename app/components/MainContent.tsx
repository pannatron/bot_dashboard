'use client';

import { useSidebar } from '../contexts/SidebarContext';

export default function MainContent({ children }: { children: React.ReactNode }) {
  const { isSidebarOpen, isMobile, isHovered } = useSidebar();
  const isExpanded = isSidebarOpen || isHovered;

  return (
    <div
      className={`relative z-10 transition-all duration-300 ${
        isMobile 
          ? '' 
          : isExpanded 
            ? 'ml-64' 
            : 'ml-20'
      }`}
    >
      {children}
    </div>
  );
}

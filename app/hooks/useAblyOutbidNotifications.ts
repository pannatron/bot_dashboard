'use client';

import { useEffect, useState, useCallback } from 'react';
import { AUCTIONS_CHANNEL, BID_EVENT } from '@/app/lib/ably';
import { ablyManager } from '@/app/lib/ably-manager';
import { Auction } from '@/app/types/auction';
import { useOptimizedSession } from './useOptimizedSession';

// Custom event for syncing notifications across components
const NOTIFICATION_UPDATE_EVENT = 'outbid-notifications-update';

// Helper function to dispatch custom events
const dispatchNotificationUpdate = (notifications: OutbidNotification[]) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_UPDATE_EVENT, {
      detail: { notifications }
    }));
  }
};

interface OutbidNotification {
  id: string;
  auctionId: string;
  bakuganName: string;
  bakuganImage?: string;
  previousBidAmount: number;
  newBidAmount: number;
  newBidderName: string;
  timestamp: Date;
  read: boolean;
}

interface UseAblyOutbidNotificationsReturn {
  notifications: OutbidNotification[];
  unreadCount: number;
  markAsRead: (notificationId: string) => void;
  markAllAsRead: () => void;
  clearNotification: (notificationId: string) => void;
  clearAllNotifications: () => void;
}

interface UseAblyOutbidNotificationsProps {
  enabled?: boolean; // Allow conditional subscription
}

export const useAblyOutbidNotifications = ({ enabled = true }: UseAblyOutbidNotificationsProps = {}): UseAblyOutbidNotificationsReturn => {
  const [notifications, setNotifications] = useState<OutbidNotification[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const { user } = useOptimizedSession();

  // Load notifications from localStorage on mount
  useEffect(() => {
    if (user) {
      const stored = localStorage.getItem(`outbid_notifications_${user.id}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          // Convert timestamp strings back to Date objects
          const withDates = parsed.map((n: any) => ({
            ...n,
            timestamp: new Date(n.timestamp)
          }));
          setNotifications(withDates);
        } catch (error) {
          console.error('Error parsing stored notifications:', error);
        }
      }
    }
  }, [user]);

  // Listen for notification updates from other components
  useEffect(() => {
    const handleNotificationUpdate = (event: CustomEvent) => {
      const { notifications: updatedNotifications } = event.detail;
      setNotifications(updatedNotifications);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(NOTIFICATION_UPDATE_EVENT, handleNotificationUpdate as EventListener);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(NOTIFICATION_UPDATE_EVENT, handleNotificationUpdate as EventListener);
      }
    };
  }, []);

  // Save notifications to localStorage whenever they change
  useEffect(() => {
    if (user) {
      if (notifications.length > 0) {
        localStorage.setItem(`outbid_notifications_${user.id}`, JSON.stringify(notifications));
      } else {
        // Remove from localStorage if no notifications
        localStorage.removeItem(`outbid_notifications_${user.id}`);
      }
    }
  }, [notifications, user]);

  // Check if user was outbid
  const checkForOutbid = useCallback((data: { 
    auctionId: string; 
    bid: any; 
    currentPrice: number; 
    auction?: Auction;
    previousBidder?: any;
    previousBidAmount?: number;
  }) => {
    console.log('🔔 Checking for outbid:', data);
    
    if (!user) {
      console.log('❌ No user found');
      return;
    }
    
    if (!data.auction) {
      console.log('❌ No auction data');
      return;
    }
    
    if (!data.previousBidder) {
      console.log('❌ No previous bidder data');
      return;
    }

    const { auction, bid, previousBidder, previousBidAmount } = data;
    
    // Check if the previous bidder was the current user
    const previousBidderUserId = previousBidder._id || previousBidder.id || previousBidder;
    const currentBidderUserId = bid.user?._id || bid.user?.id || bid.user;
    
    console.log('👤 Previous bidder:', previousBidderUserId, 'Current user:', user.id);
    console.log('👤 New bidder:', currentBidderUserId);
    
    // If the previous bidder was me and the new bidder is not me
    if (previousBidderUserId === user.id && currentBidderUserId !== user.id) {
      console.log('🚨 User was outbid! Creating notification...');
      
      const newNotification: OutbidNotification = {
        id: `${auction._id}_${Date.now()}`,
        auctionId: auction._id,
        bakuganName: auction.bakugan.names[0],
        bakuganImage: auction.bakugan.imageUrl,
        previousBidAmount: previousBidAmount || 0,
        newBidAmount: bid.amount,
        newBidderName: bid.user?.username || bid.user?.name || 'Anonymous',
        timestamp: new Date(),
        read: false
      };

      setNotifications(prev => {
        const updated = [newNotification, ...prev.slice(0, 19)];
        console.log('✅ Notification added:', newNotification);
        return updated;
      });
    } else {
      console.log('ℹ️ Not an outbid situation for current user');
    }
  }, [user]);

  // Mark notification as read
  const markAsRead = useCallback((notificationId: string) => {
    setNotifications(prev => {
      const updated = prev.map(notification => 
        notification.id === notificationId 
          ? { ...notification, read: true }
          : notification
      );
      // Dispatch event to sync with other components
      dispatchNotificationUpdate(updated);
      return updated;
    });
  }, []);

  // Mark all notifications as read
  const markAllAsRead = useCallback(() => {
    setNotifications(prev => {
      const updated = prev.map(notification => ({ ...notification, read: true }));
      // Dispatch event to sync with other components
      dispatchNotificationUpdate(updated);
      return updated;
    });
  }, []);

  // Clear specific notification
  const clearNotification = useCallback((notificationId: string) => {
    setNotifications(prev => {
      const updated = prev.filter(notification => notification.id !== notificationId);
      // Dispatch event to sync with other components
      dispatchNotificationUpdate(updated);
      return updated;
    });
  }, []);

  // Clear all notifications
  const clearAllNotifications = useCallback(() => {
    const updated: OutbidNotification[] = [];
    setNotifications(updated);
    // Dispatch event to sync with other components
    dispatchNotificationUpdate(updated);
    if (user) {
      localStorage.removeItem(`outbid_notifications_${user.id}`);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      console.log('❌ No user, skipping Ably setup');
      setIsConnected(false);
      return;
    }

    // Only subscribe if enabled
    if (!enabled) {
      console.log('🚫 Outbid notifications subscription disabled');
      setIsConnected(false);
      return;
    }

    console.log('🔌 Setting up Ably connection for outbid notifications...');

    const subscriberId = `outbid-notifications-${user.id}`;
    
    // Subscribe using the manager
    const unsubscribe = ablyManager.subscribe(
      AUCTIONS_CHANNEL,
      BID_EVENT,
      checkForOutbid,
      subscriberId
    );

    // Handle connection state changes
    const unsubscribeConnection = ablyManager.onConnectionChange((connected) => {
      setIsConnected(connected);
      if (connected) {
        console.log('✅ Ably connected for outbid notifications');
      } else {
        console.log('❌ Ably disconnected for outbid notifications');
      }
    });

    // Cleanup
    return () => {
      console.log('🧹 Cleaning up Ably connection for outbid notifications');
      unsubscribe();
      unsubscribeConnection();
    };
  }, [user, enabled, checkForOutbid]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotification,
    clearAllNotifications
  };
};

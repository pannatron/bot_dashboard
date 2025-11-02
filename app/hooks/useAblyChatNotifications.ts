'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { getAblyClient } from '@/app/lib/ably';

interface ChatNotification {
  postAuctionId: string;
  sender: {
    _id: string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
  message: string;
  timestamp: Date;
}

interface UnreadChat {
  postAuctionId: string;
  auctionId: string;
  bakuganName?: string;
  bakuganTag?: string;
  currentPrice?: number;
  buyer: any;
  seller: any;
  orderType: 'auction' | 'blind_box';
  status: string;
  unreadCount: number;
  lastMessage: {
    sender: any;
    message: string;
    timestamp: Date;
    isRead: boolean;
  } | null;
  totalMessages: number;
}

export function useAblyChatNotifications() {
  const { data: session } = useSession();
  const [chats, setChats] = useState<UnreadChat[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [latestNotification, setLatestNotification] = useState<ChatNotification | null>(null);

  // Fetch initial chats
  const fetchChats = async () => {
    try {
      const response = await fetch('/api/post-auction/unread-chats');
      if (response.ok) {
        const data = await response.json();
        setChats(data.chats || []);
        const total = (data.chats || []).reduce((sum: number, chat: UnreadChat) => sum + chat.unreadCount, 0);
        setTotalUnread(total);
      }
    } catch (error) {
      console.error('Error fetching chats:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session?.user?.id) {
      setLoading(false);
      return;
    }

    fetchChats();

    // Subscribe to user-specific channel for new messages
    const ablyClient = getAblyClient();
    ablyClient.connection.connect();
    const userChannel = ablyClient.channels.get(`user:${session.user.id}:chat`);
    
    const messageHandler = (message: any) => {
      const notification: ChatNotification = message.data;
      
      // Update latest notification for popup
      setLatestNotification(notification);
      
      // Refresh chats list
      fetchChats();
      
      // Clear notification after 5 seconds
      setTimeout(() => {
        setLatestNotification(null);
      }, 5000);
    };

    userChannel.subscribe('new-message', messageHandler);

    return () => {
      userChannel.unsubscribe('new-message', messageHandler);
    };
  }, [session?.user?.id]);

  return {
    chats,
    totalUnread,
    loading,
    latestNotification,
    refreshChats: fetchChats
  };
}

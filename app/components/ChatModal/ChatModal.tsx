'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useAblyChatNotifications } from '@/app/hooks/useAblyChatNotifications';
import { getAblyClient } from '@/app/lib/ably';
import { MessageCircle, X, Send, ChevronDown, Minimize2, ExternalLink, Search, Filter, Globe, Users } from 'lucide-react';
import Link from 'next/link';
import GlobalChatView from './GlobalChatView';

interface Message {
  _id: string;
  sender: {
    _id: string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
  message: string;
  timestamp: Date;
  isRead: boolean;
}

interface Chat {
  postAuctionId: string;
  auctionId: string;
  bakuganName: string;
  bakuganTag: string;
  currentPrice: number;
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

interface GlobalChatRoom {
  _id: string;
  name: string;
  nameEn: string;
  nameTh: string;
  description: string;
  language: string;
  icon: string;
  color: string;
}

interface GlobalMessage {
  _id: string;
  roomId: string;
  sender: {
    _id: string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
  message: string;
  timestamp: Date;
}

export default function ChatModal() {
  const { data: session } = useSession();
  const { chats, totalUnread, latestNotification, refreshChats } = useAblyChatNotifications();
  
  // Common states
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'private' | 'global'>('private');
  
  // Private chat states
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'auction' | 'blind_box'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  
  // Global chat states
  const [globalRooms, setGlobalRooms] = useState<GlobalChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [globalMessages, setGlobalMessages] = useState<GlobalMessage[]>([]);
  const [globalNewMessage, setGlobalNewMessage] = useState('');
  const [globalSending, setGlobalSending] = useState(false);
  const [loadingGlobalMessages, setLoadingGlobalMessages] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [globalUnreadCount, setGlobalUnreadCount] = useState(0);
  const [roomUnreadCounts, setRoomUnreadCounts] = useState<Record<string, number>>({});
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatListRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastNotificationIdRef = useRef<string | null>(null);

  // Load global chat rooms
  useEffect(() => {
    const loadRooms = async () => {
      setLoadingRooms(true);
      try {
        const response = await fetch('/api/global-chat/rooms');
        if (response.ok) {
          const data = await response.json();
          setGlobalRooms(data.rooms || []);
        }
      } catch (error) {
        console.error('Error loading global chat rooms:', error);
      } finally {
        setLoadingRooms(false);
      }
    };

    loadRooms();
  }, []);

  // Subscribe to global chat messages for unread count tracking (even when not expanded)
  useEffect(() => {
    if (!session?.user?.id || globalRooms.length === 0) return;

    const ablyClient = getAblyClient();
    const channels: any[] = [];

    globalRooms.forEach(room => {
      const channel = ablyClient.channels.get(`global-chat:${room._id}`);
      
      const messageHandler = (message: any) => {
        // Only increment unread if this room is not currently selected in expanded view
        if (room._id !== selectedRoom || !isExpanded || activeTab !== 'global') {
          // Increment total global unread count
          setGlobalUnreadCount(prev => prev + 1);
          
          // Increment unread count for this specific room
          setRoomUnreadCounts(prev => ({
            ...prev,
            [room._id]: (prev[room._id] || 0) + 1
          }));
        }
      };

      channel.subscribe('new-message', messageHandler);
      channels.push({ channel, handler: messageHandler });
    });

    return () => {
      channels.forEach(({ channel, handler }) => {
        channel.unsubscribe('new-message', handler);
      });
    };
  }, [globalRooms, selectedRoom, isExpanded, activeTab, session?.user?.id]);

  // Reset unread counts when selecting a room in global chat
  useEffect(() => {
    if (activeTab === 'global' && isExpanded && selectedRoom) {
      // Reset the selected room's unread count
      setRoomUnreadCounts(prev => ({
        ...prev,
        [selectedRoom]: 0
      }));
      
      // Recalculate total global unread count
      setGlobalUnreadCount(prev => {
        const roomCount = roomUnreadCounts[selectedRoom] || 0;
        return Math.max(0, prev - roomCount);
      });
    }
  }, [activeTab, isExpanded, selectedRoom, roomUnreadCounts]);

  // Reset all global unread counts when switching to global tab and expanding without selecting a room
  useEffect(() => {
    if (activeTab === 'global' && isExpanded && !selectedRoom) {
      setGlobalUnreadCount(0);
    }
  }, [activeTab, isExpanded, selectedRoom]);


  // Auto scroll to bottom when new message arrives
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Subscribe to realtime messages for selected chat
  useEffect(() => {
    if (!selectedChat || !session?.user?.id) return;

    const ablyClient = getAblyClient();
    const channel = ablyClient.channels.get(`post-auction:${selectedChat}`);

    const messageHandler = (message: any) => {
      setMessages(prev => [...prev, message.data]);
      refreshChats();
    };

    channel.subscribe('new-message', messageHandler);

    return () => {
      channel.unsubscribe('new-message', messageHandler);
    };
  }, [selectedChat, session?.user?.id, refreshChats]);

  // Load messages for selected chat
  const loadMessages = async (postAuctionId: string) => {
    setLoadingMessages(true);
    try {
      const response = await fetch(`/api/post-auction/${postAuctionId}/messages`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Handle chat selection
  const handleChatSelect = (postAuctionId: string) => {
    setSelectedChat(postAuctionId);
    setIsExpanded(true);
    loadMessages(postAuctionId);
  };

  // Send message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedChat || sending) return;

    setSending(true);
    try {
      const response = await fetch(`/api/post-auction/${selectedChat}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newMessage.trim() })
      });

      if (response.ok) {
        setNewMessage('');
        refreshChats();
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  // Filter chats based on search and filters
  const filteredChats = chats.filter(chat => {
    // Search filter
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      chat.bakuganName?.toLowerCase().includes(searchLower) ||
      chat.bakuganTag?.toLowerCase().includes(searchLower) ||
      chat.buyer?.name?.toLowerCase().includes(searchLower) ||
      chat.seller?.name?.toLowerCase().includes(searchLower);

    // Status filter
    const matchesStatus = statusFilter === 'all' || chat.status === statusFilter;

    // Order type filter
    const matchesOrderType = orderTypeFilter === 'all' || chat.orderType === orderTypeFilter;

    return matchesSearch && matchesStatus && matchesOrderType;
  });

  // Get selected chat details
  const selectedChatData = chats.find(chat => chat.postAuctionId === selectedChat);

  // Format price
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('th-TH').format(price);
  };

  // Format timestamp
  const formatTime = (date: Date) => {
    const d = new Date(date);
    return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date) => {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (d.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    }
  };

  // Get order type label and color
  const getOrderTypeDisplay = (orderType: 'auction' | 'blind_box') => {
    if (orderType === 'auction') {
      return { label: 'Auction', color: 'bg-purple-500' };
    } else {
      return { label: 'Blind Box', color: 'bg-pink-500' };
    }
  };

  // Get status label and color
  const getStatusDisplay = (status: string) => {
    const statusMap: Record<string, { label: string; color: string }> = {
      payment_pending: { label: 'Pending', color: 'bg-yellow-500' },
      payment_confirmed: { label: 'Paid', color: 'bg-green-500' },
      shipped: { label: 'Shipped', color: 'bg-blue-500' },
      delivered: { label: 'Delivered', color: 'bg-cyan-500' },
      completed: { label: 'Completed', color: 'bg-gray-500' },
      disputed: { label: 'Disputed', color: 'bg-red-500' },
      cancelled: { label: 'Cancelled', color: 'bg-gray-400' },
      awaiting_return: { label: 'Returning', color: 'bg-orange-500' },
      under_review: { label: 'Review', color: 'bg-indigo-500' },
    };
    return statusMap[status] || { label: status, color: 'bg-gray-500' };
  };

  if (!session) return null;

  return (
    <>
      {/* Notification Popup - Show when modal is closed OR when in global chat */}
      {latestNotification && (!isOpen || (isOpen && activeTab === 'global')) && (
        <div 
          onClick={() => {
            // Switch to private chat and open the conversation
            setActiveTab('private');
            setIsOpen(true);
            setIsExpanded(true);
            handleChatSelect(latestNotification.postAuctionId);
          }}
          className="fixed bottom-16 right-4 bg-white dark:bg-gray-800 rounded-lg shadow-2xl p-3 max-w-xs z-50 animate-slide-in-right border border-gray-200 dark:border-gray-700 cursor-pointer hover:shadow-3xl hover:scale-[1.02] transition-all"
        >
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <MessageCircle className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  {latestNotification.sender.name}
                </p>
                <span className="bg-blue-500 text-white text-xs px-1.5 py-0.5 rounded-full font-medium">
                  Private
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                {latestNotification.message}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                Click to view conversation
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Chat Button */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          setIsExpanded(false);
          setSelectedChat(null);
        }}
        className="fixed bottom-4 right-4 w-11 h-11 bg-gradient-to-br from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all z-40 flex items-center justify-center group"
      >
        <MessageCircle className="w-5 h-5" />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse">
            {totalUnread > 99 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {/* Chat Modal */}
      {isOpen && (
        <div
          className={`fixed bottom-16 right-4 bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden transition-all duration-300 z-40 ${
            isExpanded 
              ? isSidebarHovered 
                ? 'w-[480px] h-[420px]' 
                : 'w-[340px] h-[420px]'
              : 'w-72 h-80'
          }`}
        >
          {/* Header with Tabs */}
          <div className="bg-gradient-to-r from-slate-700 to-slate-800">
            {/* Top Bar */}
            <div className="flex items-center justify-between p-3 pb-2">
              <div className="flex items-center gap-2 text-white">
                <MessageCircle className="w-4 h-4" />
                <h3 className="font-semibold text-sm">Messages</h3>
                {!isExpanded && totalUnread > 0 && activeTab === 'private' && (
                  <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs">
                    {totalUnread}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isExpanded && (
                  <button
                    onClick={() => {
                      setIsExpanded(false);
                      setSelectedChat(null);
                    }}
                    className="text-white/80 hover:text-white transition-colors"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-white/80 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            {/* Tabs */}
            <div className="flex border-b border-white/10 px-4">
              <button
                onClick={() => setActiveTab('private')}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors relative ${
                  activeTab === 'private'
                    ? 'text-white'
                    : 'text-white/60 hover:text-white/80'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Private</span>
                {totalUnread > 0 && (
                  <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold ml-1">
                    {totalUnread}
                  </span>
                )}
                {activeTab === 'private' && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white"></div>
                )}
              </button>
              <button
                onClick={() => setActiveTab('global')}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors relative ${
                  activeTab === 'global'
                    ? 'text-white'
                    : 'text-white/60 hover:text-white/80'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Global</span>
                {globalUnreadCount > 0 && (
                  <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold ml-1">
                    {globalUnreadCount}
                  </span>
                )}
                {activeTab === 'global' && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white"></div>
                )}
              </button>
            </div>
          </div>

          {/* Content */}
          {activeTab === 'global' ? (
            /* Global Chat View */
            isExpanded ? (
              <GlobalChatView 
                onUnreadCountChange={setGlobalUnreadCount}
                onRoomUnreadCountsChange={setRoomUnreadCounts}
              />
            ) : (
              /* Global Room List - Not Expanded */
              <div ref={chatListRef} className="flex-1 overflow-y-auto">
                {loadingRooms ? (
                  <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-3"></div>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      Loading rooms...
                    </p>
                  </div>
                ) : globalRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                    <Globe className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      No global rooms available
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {globalRooms.map((room) => {
                      const unreadCount = roomUnreadCounts[room._id] || 0;
                      
                      return (
                        <button
                          key={room._id}
                          onClick={() => {
                            setSelectedRoom(room._id);
                            setIsExpanded(true);
                          }}
                          className="w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left border-b border-gray-100 dark:border-gray-700 last:border-b-0"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className="text-3xl relative flex-shrink-0">
                                {room.icon}
                                {unreadCount > 0 && (
                                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                  </span>
                                )}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-bold text-gray-900 dark:text-white text-sm mb-0.5">
                                    {room.nameEn}
                                  </p>
                                  {unreadCount > 0 && (
                                    <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">
                                      {unreadCount}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                                  {room.description}
                                </p>
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )
          ) : !isExpanded ? (
            /* Chat List - Not Expanded */
            <div ref={chatListRef} className="flex-1 overflow-y-auto">
              {chats.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                  <MessageCircle className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                  <p className="text-gray-500 dark:text-gray-400 text-sm">
                    No messages yet
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {chats.map((chat) => {
                    const orderTypeDisplay = getOrderTypeDisplay(chat.orderType);
                    const statusDisplay = getStatusDisplay(chat.status);
                    
                    return (
                      <button
                        key={chat.postAuctionId}
                        onClick={() => handleChatSelect(chat.postAuctionId)}
                        className="w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left border-b border-gray-100 dark:border-gray-700 last:border-b-0"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                              {/* Unread Count Badge */}
                              {chat.unreadCount > 0 && (
                                <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">
                                  {chat.unreadCount}
                                </span>
                              )}
                              {/* Order Type Tag */}
                              <span className={`${orderTypeDisplay.color} text-white text-xs px-2 py-0.5 rounded-full font-medium`}>
                                {orderTypeDisplay.label}
                              </span>
                              {/* Status Tag */}
                              <span className={`${statusDisplay.color} text-white text-xs px-2 py-0.5 rounded-full font-medium`}>
                                {statusDisplay.label}
                              </span>
                            </div>
                            <p className="font-bold text-gray-900 dark:text-white text-sm mb-0.5">
                              {chat.bakuganName || 'ไม่ระบุชื่อ'}
                              {chat.bakuganTag && (
                                <span className="ml-1 text-gray-500 dark:text-gray-400 font-normal text-xs">
                                  ({chat.bakuganTag})
                                </span>
                              )}
                            </p>
                            {chat.currentPrice && (
                              <p className="text-sm font-bold text-blue-600 dark:text-blue-400 mb-0.5">
                                ฿{formatPrice(chat.currentPrice)}
                              </p>
                            )}
                            {chat.lastMessage && (
                              <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                                {chat.lastMessage.sender.name}: {chat.lastMessage.message}
                              </p>
                            )}
                          </div>
                          {chat.lastMessage && (
                            <span className="text-xs text-gray-400 whitespace-nowrap">
                              {formatDate(new Date(chat.lastMessage.timestamp))}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Expanded View - Chat List + Conversation */
            <div className="flex h-full">
              {/* Left Sidebar - Chat List - Collapsible on hover */}
              <div 
                className={`flex-shrink-0 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-gray-800 transition-all duration-300 ease-in-out relative overflow-hidden ${
                  isSidebarHovered ? 'w-64' : 'w-12'
                }`}
                onMouseEnter={() => setIsSidebarHovered(true)}
                onMouseLeave={() => setIsSidebarHovered(false)}
              >
                {/* Search and Filter - Hidden when collapsed */}
                <div className={`p-3 border-b border-gray-200 dark:border-gray-700 space-y-2 flex-shrink-0 transition-opacity duration-300 ${
                  isSidebarHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search chats..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                  >
                    <Filter className="w-3 h-3" />
                    Filters
                    {(statusFilter !== 'all' || orderTypeFilter !== 'all') && (
                      <span className="bg-blue-500 text-white px-1.5 py-0.5 rounded-full text-xs">•</span>
                    )}
                  </button>
                  
                  {/* Filter Options */}
                  {showFilters && (
                    <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                      <div>
                        <label className="text-xs text-gray-600 dark:text-gray-400 block mb-1">Order Type</label>
                        <select
                          value={orderTypeFilter}
                          onChange={(e) => setOrderTypeFilter(e.target.value as any)}
                          className="w-full text-xs px-2 py-1 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="all">All</option>
                          <option value="auction">Auction</option>
                          <option value="blind_box">Blind Box</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 dark:text-gray-400 block mb-1">Status</label>
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="w-full text-xs px-2 py-1 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="all">All</option>
                          <option value="payment_pending">Pending</option>
                          <option value="payment_confirmed">Paid</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="completed">Completed</option>
                          <option value="disputed">Disputed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsed View - Skeleton hints */}
                <div className={`flex flex-col gap-3 p-3 transition-opacity duration-300 absolute inset-0 overflow-hidden bg-white dark:bg-gray-800 pointer-events-none ${
                  isSidebarHovered ? 'opacity-0' : 'opacity-100'
                }`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-2 opacity-30">
                      <div className="w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500 flex-shrink-0"></div>
                      <div className="h-2 bg-gray-300 dark:bg-gray-600 rounded flex-1"></div>
                    </div>
                  ))}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                    <ChevronDown className="w-4 h-4 text-gray-400 rotate-90" />
                  </div>
                </div>

                {/* Chat List - Hidden when collapsed */}
                <div className={`flex-1 overflow-y-auto min-h-0 transition-opacity duration-300 ${
                  isSidebarHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  {filteredChats.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full p-4 text-center">
                      <MessageCircle className="w-8 h-8 text-gray-300 dark:text-gray-600 mb-2" />
                      <p className="text-gray-500 dark:text-gray-400 text-xs">
                        {searchQuery || statusFilter !== 'all' || orderTypeFilter !== 'all' 
                          ? 'No chats found' 
                          : 'No messages yet'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                      {filteredChats.map((chat) => {
                        const orderTypeDisplay = getOrderTypeDisplay(chat.orderType);
                        const statusDisplay = getStatusDisplay(chat.status);
                        const isActive = selectedChat === chat.postAuctionId;
                        
                        return (
                          <button
                            key={chat.postAuctionId}
                            onClick={() => handleChatSelect(chat.postAuctionId)}
                            className={`w-full p-2.5 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
                              isActive ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : ''
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1 mb-1 flex-wrap">
                                  {chat.unreadCount > 0 && (
                                    <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">
                                      {chat.unreadCount}
                                    </span>
                                  )}
                                  <span className={`${orderTypeDisplay.color} text-white text-xs px-1.5 py-0.5 rounded-full font-medium`}>
                                    {orderTypeDisplay.label}
                                  </span>
                                  <span className={`${statusDisplay.color} text-white text-xs px-1.5 py-0.5 rounded-full font-medium`}>
                                    {statusDisplay.label}
                                  </span>
                                </div>
                                <p className="font-semibold text-gray-900 dark:text-white text-xs mb-0.5 truncate">
                                  {chat.bakuganName || 'No name'}
                                </p>
                                {chat.currentPrice && (
                                  <p className="text-xs font-bold text-blue-600 dark:text-blue-400 mb-0.5">
                                    ฿{formatPrice(chat.currentPrice)}
                                  </p>
                                )}
                                {chat.lastMessage && (
                                  <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                                    {chat.lastMessage.message}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side - Conversation */}
              <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-gray-900">
                {selectedChat && selectedChatData ? (
                  <>
                    {/* Chat Header */}
                    <div className="bg-gradient-to-r from-slate-700 to-slate-800 p-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0 flex items-center gap-3 flex-wrap">
                          {/* Name */}
                          <div className="text-white font-semibold text-sm">
                            {selectedChatData.bakuganName || 'No name'}
                            {selectedChatData.bakuganTag && (
                              <span className="ml-2 text-white/70 font-normal text-xs">
                                ({selectedChatData.bakuganTag})
                              </span>
                            )}
                          </div>
                          
                          {/* Status Badge */}
                          {(() => {
                            const statusDisplay = getStatusDisplay(selectedChatData.status);
                            return (
                              <span className={`${statusDisplay.color} text-white text-xs px-2.5 py-1 rounded-full font-medium`}>
                                {statusDisplay.label}
                              </span>
                            );
                          })()}
                          
                          {/* Price */}
                          {selectedChatData.currentPrice && (
                            <div className="text-amber-200 font-bold text-base">
                              ฿{formatPrice(selectedChatData.currentPrice)}
                            </div>
                          )}
                        </div>
                        
                        <Link
                          href={`/post-auction/${selectedChatData.postAuctionId}`}
                          className="flex-shrink-0 bg-white/15 hover:bg-white/25 transition-colors rounded-lg p-2"
                          title="View Post-Auction"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-white/90" />
                        </Link>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {loadingMessages ? (
                        <div className="space-y-3">
                          {/* Skeleton Loading */}
                          {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[70%] rounded-lg p-3 ${
                                i % 2 === 0 ? 'bg-gray-200 dark:bg-gray-700' : 'bg-gray-100 dark:bg-gray-700'
                              }`}>
                                <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-24 mb-2 animate-pulse"></div>
                                <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-32 animate-pulse"></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                          No messages yet
                        </div>
                      ) : (
                        messages.map((msg) => {
                          const isOwnMessage = msg.sender._id === session.user?.id;
                          return (
                            <div
                              key={msg._id}
                              className={`flex flex-col ${isOwnMessage ? 'items-end' : 'items-start'}`}
                            >
                              {/* Sender Name - Outside bubble for non-own messages */}
                              {!isOwnMessage && (
                                <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1 px-1">
                                  {msg.sender.name}
                                </p>
                              )}
                              
                              {/* Message Bubble - Only contains message content */}
                              <div
                                className={`max-w-[70%] rounded-lg px-3 py-2 ${
                                  isOwnMessage
                                    ? 'bg-blue-500 text-white rounded-tr-sm'
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-tl-sm'
                                }`}
                              >
                                <p className="text-sm break-words">{msg.message}</p>
                              </div>
                              
                              {/* Timestamp - Outside bubble, below message */}
                              <p className={`text-xs mt-1 px-1 ${
                                isOwnMessage 
                                  ? 'text-gray-400 dark:text-gray-500' 
                                  : 'text-gray-400 dark:text-gray-500'
                              }`}>
                                {formatTime(new Date(msg.timestamp))}
                              </p>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Message Input */}
                    <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          placeholder="Type a message..."
                          className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                          disabled={sending}
                        />
                        <button
                          type="submit"
                          disabled={!newMessage.trim() || sending}
                          className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                    Select a chat to start messaging
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

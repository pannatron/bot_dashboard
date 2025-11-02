'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { getAblyClient } from '@/app/lib/ably';
import { Send, Bell, ChevronDown } from 'lucide-react';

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

interface GlobalChatViewProps {
  onUnreadCountChange?: (count: number) => void;
  onRoomUnreadCountsChange?: (counts: Record<string, number>) => void;
}

export default function GlobalChatView({ onUnreadCountChange, onRoomUnreadCountsChange }: GlobalChatViewProps) {
  const { data: session } = useSession();
  
  const [globalRooms, setGlobalRooms] = useState<GlobalChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [globalMessages, setGlobalMessages] = useState<GlobalMessage[]>([]);
  const [globalNewMessage, setGlobalNewMessage] = useState('');
  const [globalSending, setGlobalSending] = useState(false);
  const [loadingGlobalMessages, setLoadingGlobalMessages] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomUnreadCounts, setRoomUnreadCounts] = useState<Record<string, number>>({});
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [globalMessages]);

  // Load global chat rooms
  useEffect(() => {
    const loadRooms = async () => {
      setLoadingRooms(true);
      try {
        const response = await fetch('/api/global-chat/rooms');
        if (response.ok) {
          const data = await response.json();
          setGlobalRooms(data.rooms || []);
          
          // Auto-select first room if available
          if (data.rooms && data.rooms.length > 0 && !selectedRoom) {
            setSelectedRoom(data.rooms[0]._id);
          }
        }
      } catch (error) {
        console.error('Error loading global chat rooms:', error);
      } finally {
        setLoadingRooms(false);
      }
    };

    loadRooms();
  }, []);

  // Load messages when room is selected
  useEffect(() => {
    if (!selectedRoom) return;

    const loadMessages = async () => {
      setLoadingGlobalMessages(true);
      try {
        const response = await fetch(`/api/global-chat/${selectedRoom}/messages`);
        if (response.ok) {
          const data = await response.json();
          setGlobalMessages(data.messages || []);
        }
      } catch (error) {
        console.error('Error loading global messages:', error);
      } finally {
        setLoadingGlobalMessages(false);
      }
    };

    loadMessages();
  }, [selectedRoom]);

  // Subscribe to real-time global chat messages for all rooms
  useEffect(() => {
    if (!session?.user?.id || globalRooms.length === 0) return;

    const ablyClient = getAblyClient();
    const channels: any[] = [];

    globalRooms.forEach(room => {
      const channel = ablyClient.channels.get(`global-chat:${room._id}`);
      
      const messageHandler = (message: any) => {
        // If this is the selected room, add to messages
        if (room._id === selectedRoom) {
          setGlobalMessages(prev => [...prev, message.data]);
        } else {
          // Otherwise, increment unread count for this room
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
  }, [globalRooms, selectedRoom, session?.user?.id]);

  // Calculate and update total unread count
  useEffect(() => {
    const total = Object.values(roomUnreadCounts).reduce((sum, count) => sum + count, 0);
    if (onUnreadCountChange) {
      onUnreadCountChange(total);
    }
    if (onRoomUnreadCountsChange) {
      onRoomUnreadCountsChange(roomUnreadCounts);
    }
  }, [roomUnreadCounts, onUnreadCountChange, onRoomUnreadCountsChange]);

  // Mark messages as read when room is selected
  useEffect(() => {
    if (selectedRoom) {
      setRoomUnreadCounts(prev => ({
        ...prev,
        [selectedRoom]: 0
      }));
    }
  }, [selectedRoom]);

  // Send global message
  const handleSendGlobalMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalNewMessage.trim() || !selectedRoom || globalSending) return;

    setGlobalSending(true);
    try {
      const response = await fetch(`/api/global-chat/${selectedRoom}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: globalNewMessage.trim() })
      });

      if (response.ok) {
        setGlobalNewMessage('');
      }
    } catch (error) {
      console.error('Error sending global message:', error);
    } finally {
      setGlobalSending(false);
    }
  };

  // Format timestamp
  const formatTime = (date: Date) => {
    const d = new Date(date);
    return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  };

  const selectedRoomData = globalRooms.find(room => room._id === selectedRoom);

  if (loadingRooms) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500 dark:text-gray-400">Loading rooms...</div>
      </div>
    );
  }

  if (globalRooms.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500 dark:text-gray-400">No global chat rooms available</div>
      </div>
    );
  }

  return (
    /* Expanded View - Room List + Conversation */
    <div className="flex h-full">
      {/* Left Sidebar - Room List - Collapsible on hover */}
      <div 
        className={`flex-shrink-0 border-r border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-gray-800 transition-all duration-300 ease-in-out relative overflow-hidden ${
          isSidebarHovered ? 'w-48' : 'w-12'
        }`}
        onMouseEnter={() => setIsSidebarHovered(true)}
        onMouseLeave={() => setIsSidebarHovered(false)}
      >
        {/* Header - Hidden when collapsed */}
        <div className={`p-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0 transition-opacity duration-300 ${
          isSidebarHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}>
          <h3 className="font-semibold text-sm text-gray-900 dark:text-white">Global Rooms</h3>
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
        
        {/* Room List - Hidden when collapsed */}
        <div className={`flex-1 overflow-y-auto min-h-0 transition-opacity duration-300 ${
          isSidebarHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}>
          {globalRooms.map((room) => {
            const isActive = selectedRoom === room._id;
            const unreadCount = roomUnreadCounts[room._id] || 0;
            
            return (
              <button
                key={room._id}
                onClick={() => setSelectedRoom(room._id)}
                className={`w-full p-2.5 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
                  isActive ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : ''
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-1 flex-wrap">
                      <span className="text-2xl relative flex-shrink-0">
                        {room.icon}
                        {unreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="font-semibold text-gray-900 dark:text-white text-xs mb-0.5 truncate">
                      {room.nameEn}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                      {room.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Side - Conversation */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-gray-900">
        {selectedRoom && selectedRoomData ? (
          <>
            {/* Chat Header */}
            <div 
              className="p-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0"
              style={{ backgroundColor: selectedRoomData.color + '20' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0 flex items-center gap-3 flex-wrap">
                  <span className="text-2xl">{selectedRoomData.icon}</span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                      {selectedRoomData.nameEn}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {selectedRoomData.description}
                    </p>
                  </div>
                </div>
                
                <button 
                  className="flex-shrink-0 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                  title="Notifications (coming soon)"
                >
                  <Bell className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingGlobalMessages ? (
                <div className="space-y-3">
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
              ) : globalMessages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                globalMessages.map((msg) => {
                  const isOwnMessage = msg.sender._id === session?.user?.id;
                  return (
                    <div
                      key={msg._id}
                      className={`flex flex-col ${isOwnMessage ? 'items-end' : 'items-start'}`}
                    >
                      {!isOwnMessage && (
                        <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1 px-1">
                          {msg.sender.name}
                          {msg.sender.isAdmin && (
                            <span className="ml-1 bg-red-500 text-white px-1.5 py-0.5 rounded text-xs">
                              Admin
                            </span>
                          )}
                        </p>
                      )}
                      
                      <div
                        className={`max-w-[70%] rounded-lg px-3 py-2 ${
                          isOwnMessage
                            ? 'bg-blue-500 text-white rounded-tr-sm'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-tl-sm'
                        }`}
                      >
                        <p className="text-sm break-words">{msg.message}</p>
                      </div>
                      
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
            <form onSubmit={handleSendGlobalMessage} className="p-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={globalNewMessage}
                  onChange={(e) => setGlobalNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  disabled={globalSending}
                />
                <button
                  type="submit"
                  disabled={!globalNewMessage.trim() || globalSending}
                  className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            Select a room to start chatting
          </div>
        )}
      </div>
    </div>
  );
}

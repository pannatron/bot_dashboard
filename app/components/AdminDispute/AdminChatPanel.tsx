'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';

interface Message {
  _id: string;
  sender: {
    _id: string;
    name: string;
    email: string;
  };
  message: string;
  timestamp: string;
  isRead: boolean;
  isAdmin?: boolean;
}

interface AdminChatPanelProps {
  messages: Message[];
  onSendMessage: (message: string) => Promise<void>;
  loading?: boolean;
}

export default function AdminChatPanel({ messages, onSendMessage, loading }: AdminChatPanelProps) {
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || sending) return;

    setSending(true);
    try {
      await onSendMessage(newMessage.trim());
      setNewMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="bg-gradient-to-b from-gray-900/50 to-gray-800/30 backdrop-blur-xl rounded-2xl border border-gray-800/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] p-6">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-blue-400">💬</span>
        <h3 className="text-lg font-semibold text-white">Admin Chat</h3>
        <span className="text-xs text-gray-500">• Communicate with buyer and seller</span>
      </div>

      {/* Messages */}
      <div className="max-h-64 overflow-y-auto space-y-3 mb-4">
        {messages.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">No messages yet</p>
        ) : (
          messages.map((message) => (
            <div 
              key={message._id} 
              className={`rounded-lg p-3 ${
                message.isAdmin 
                  ? 'bg-blue-500/20 border border-blue-500/30 ml-4' 
                  : 'bg-gray-700/30'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {message.isAdmin && (
                  <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium">
                    Admin
                  </span>
                )}
                <span className={`text-sm font-medium ${message.isAdmin ? 'text-blue-300' : 'text-white'}`}>
                  {message.sender.name}
                </span>
                <span className="text-xs text-gray-500">
                  {formatDistanceToNow(new Date(message.timestamp), { addSuffix: true, locale: enUS })}
                </span>
              </div>
              <p className={`text-sm ${message.isAdmin ? 'text-blue-100' : 'text-gray-300'}`}>
                {message.message}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Message Input */}
      <div className="space-y-3">
        <textarea
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type your message as admin..."
          rows={3}
          className="w-full bg-gray-700/30 border border-gray-600/30 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
          disabled={loading || sending}
        />
        <button
          onClick={handleSendMessage}
          disabled={!newMessage.trim() || loading || sending}
          className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
        >
          {sending ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              Sending...
            </>
          ) : (
            <>
              <span>📤</span>
              Send Message
            </>
          )}
        </button>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { getAblyClient } from '@/app/lib/ably';

export default function ChatNotificationHandler() {
  const { data: session } = useSession();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioReady, setAudioReady] = useState(false);

  // Initialize audio
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const audio = new Audio('/new-message-31-183617.mp3');
      audio.volume = 0.5;
      audio.preload = 'auto';
      
      // Try to initialize audio context on user interaction
      const enableAudio = () => {
        audio.play().then(() => {
          audio.pause();
          audio.currentTime = 0;
          setAudioReady(true);
        }).catch(() => {
          // Audio not ready yet
        });
      };
      
      // Listen for any user interaction to enable audio
      const events = ['click', 'touchstart', 'keydown', 'mousedown'];
      events.forEach(event => {
        document.addEventListener(event, enableAudio, { once: true });
      });
      
      audioRef.current = audio;
      
      return () => {
        events.forEach(event => {
          document.removeEventListener(event, enableAudio);
        });
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
      };
    }
  }, []);

  // Subscribe to chat notifications
  useEffect(() => {
    if (!session?.user?.id) return;

    const ablyClient = getAblyClient();
    ablyClient.connection.connect();
    const userChannel = ablyClient.channels.get(`user:${session.user.id}:chat`);
    
    const messageHandler = (message: any) => {
      // Play notification sound
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(err => {
          console.log('Audio play failed:', err);
          // Try to enable audio on next user interaction
          if (!audioReady) {
            const enableAudio = () => {
              audioRef.current?.play().then(() => {
                setAudioReady(true);
              }).catch(() => {});
            };
            const events = ['click', 'touchstart', 'keydown', 'mousedown'];
            events.forEach(event => {
              document.addEventListener(event, enableAudio, { once: true });
            });
          }
        });
      }
    };

    userChannel.subscribe('new-message', messageHandler);

    return () => {
      userChannel.unsubscribe('new-message', messageHandler);
    };
  }, [session?.user?.id, audioReady]);

  return null; // This component doesn't render anything
}

'use client';

import { getAblyClient } from './ably';
import * as Ably from 'ably';

interface SubscriptionHandler {
  id: string;
  handler: Function;
}

interface ChannelSubscription {
  channel: Ably.RealtimeChannel;
  eventHandlers: Map<string, SubscriptionHandler[]>;
  subscriberCount: number;
  isAttaching: boolean;
  isDetaching: boolean;
  attachPromise?: Promise<void>;
  detachPromise?: Promise<void>;
}

class AblyConnectionManager {
  private static instance: AblyConnectionManager;
  private channels: Map<string, ChannelSubscription> = new Map();
  private connectionHandlers: Set<Function> = new Set();
  private isConnected: boolean = false;
  private isTabVisible: boolean = true;
  private pausedSubscriptions: Map<string, boolean> = new Map();

  private constructor() {
    this.setupConnectionHandlers();
    this.setupVisibilityHandlers();
  }

  static getInstance(): AblyConnectionManager {
    if (!this.instance) {
      this.instance = new AblyConnectionManager();
    }
    return this.instance;
  }

  private setupConnectionHandlers() {
    // Only setup connection handlers in browser environment
    if (typeof window === 'undefined') return;

    const handleConnected = () => {
      console.log('🟢 [AblyManager] Connected to Ably');
      this.isConnected = true;
      this.connectionHandlers.forEach(handler => handler(true));
    };

    const handleDisconnected = () => {
      console.log('🔴 [AblyManager] Disconnected from Ably');
      this.isConnected = false;
      this.connectionHandlers.forEach(handler => handler(false));
    };

    const handleError = (err: any) => {
      console.error('❌ [AblyManager] Connection error:', err);
      this.isConnected = false;
      this.connectionHandlers.forEach(handler => handler(false));
      
      // Check for WebSocket buffer issues
      if (err?.message?.includes('bufferUtil') || err?.message?.includes('mask is not a function')) {
        console.warn('⚠️ [AblyManager] Detected WebSocket buffer issue, connection will fallback to polling');
      }
    };

    const handleSuspended = () => {
      console.warn('⏸️ [AblyManager] Connection suspended');
      this.isConnected = false;
      this.connectionHandlers.forEach(handler => handler(false));
    };

    try {
      const client = getAblyClient();
      client.connection.on('connected', handleConnected);
      client.connection.on('disconnected', handleDisconnected);
      client.connection.on('failed', handleError);
      client.connection.on('suspended', handleSuspended);

      // Set initial state
      this.isConnected = client.connection.state === 'connected';
      
      // Connect the client with retry logic
      this.connectWithRetry(client);
    } catch (error) {
      console.error('❌ [AblyManager] Failed to setup connection handlers:', error);
    }
  }

  private connectWithRetry(client: any, retryCount = 0) {
    const maxRetries = 3;
    
    try {
      client.connect();
    } catch (error) {
      console.error(`❌ [AblyManager] Connection attempt ${retryCount + 1} failed:`, error);
      
      if (retryCount < maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff
        console.log(`🔄 [AblyManager] Retrying connection in ${delay}ms...`);
        setTimeout(() => {
          this.connectWithRetry(client, retryCount + 1);
        }, delay);
      } else {
        console.error('❌ [AblyManager] Max connection retries exceeded');
      }
    }
  }

  private setupVisibilityHandlers() {
    if (typeof document === 'undefined') return;
    
    const handleVisibilityChange = () => {
      const wasVisible = this.isTabVisible;
      this.isTabVisible = !document.hidden;
      
      console.log(`👁️ [AblyManager] Tab visibility changed: ${this.isTabVisible ? 'visible' : 'hidden'}`);
      
      if (!wasVisible && this.isTabVisible) {
        // Tab became visible - resume paused subscriptions
        this.resumeSubscriptions();
      } else if (wasVisible && !this.isTabVisible) {
        // Tab became hidden - pause subscriptions
        this.pauseSubscriptions();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Set initial state
    this.isTabVisible = !document.hidden;
  }

  private pauseSubscriptions() {
    console.log('⏸️ [AblyManager] Pausing subscriptions due to tab visibility');
    
    this.channels.forEach((channelSub, channelName) => {
      if (channelSub.subscriberCount > 0) {
        console.log(`⏸️ [AblyManager] Pausing channel: ${channelName}`);
        this.pausedSubscriptions.set(channelName, true);
        
        // Unsubscribe from all events but keep the subscription data
        channelSub.eventHandlers.forEach((handlers, eventName) => {
          try {
            channelSub.channel.unsubscribe(eventName);
          } catch (error) {
            console.warn(`⚠️ [AblyManager] Error unsubscribing from ${eventName} on ${channelName}:`, error);
          }
        });
      }
    });
  }

  private async resumeSubscriptions() {
    console.log('▶️ [AblyManager] Resuming subscriptions due to tab visibility');
    
    // Convert to array to avoid iterator issues
    const pausedEntries = Array.from(this.pausedSubscriptions.entries());
    
    for (const [channelName, isPaused] of pausedEntries) {
      if (isPaused) {
        const channelSub = this.channels.get(channelName);
        if (channelSub) {
          console.log(`▶️ [AblyManager] Resuming channel: ${channelName}`);
          
          try {
            // Wait for any pending operations to complete
            await this.waitForChannelReady(channelSub);
            
            // Re-subscribe to all events
            channelSub.eventHandlers.forEach((handlers, eventName) => {
              try {
                channelSub.channel.subscribe(eventName, (message: Ably.Message) => {
                  handlers.forEach(({ handler }) => {
                    try {
                      handler(message.data);
                    } catch (error) {
                      console.error(`Error in event handler for ${eventName}:`, error);
                    }
                  });
                });
              } catch (error) {
                console.warn(`⚠️ [AblyManager] Error subscribing to ${eventName} on ${channelName}:`, error);
              }
            });
          } catch (error) {
            console.error(`❌ [AblyManager] Error resuming channel ${channelName}:`, error);
          }
        }
        this.pausedSubscriptions.set(channelName, false);
      }
    }
  }

  subscribe(
    channelName: string, 
    eventName: string, 
    handler: Function, 
    subscriberId: string
  ): () => void {
    console.log(`📡 [AblyManager] Subscribe: ${subscriberId} to ${channelName}:${eventName}`);
    
    // Get or create channel subscription
    let channelSub = this.channels.get(channelName);
    
    if (!channelSub) {
      console.log(`🆕 [AblyManager] Creating new channel: ${channelName}`);
      try {
        const client = getAblyClient();
        const channel = client.channels.get(channelName);
        channelSub = {
          channel,
          eventHandlers: new Map(),
          subscriberCount: 0,
          isAttaching: false,
          isDetaching: false
        };
        this.channels.set(channelName, channelSub);
      } catch (error) {
        console.error('Failed to create Ably channel:', error);
        // Return a no-op cleanup function if channel creation fails
        return () => {};
      }
    }

    channelSub.subscriberCount++;

    // Get or create event handlers array
    let eventHandlers = channelSub.eventHandlers.get(eventName);
    if (!eventHandlers) {
      eventHandlers = [];
      channelSub.eventHandlers.set(eventName, eventHandlers);
      
      // Only subscribe if tab is visible or not paused
      const isPaused = this.pausedSubscriptions.get(channelName);
      if (this.isTabVisible && !isPaused) {
        // Subscribe to the event with a multiplexer and error handling
        this.safeSubscribe(channelSub, eventName);
      }
    }

    // Add handler
    const subscriptionHandler: SubscriptionHandler = {
      id: subscriberId,
      handler
    };
    eventHandlers.push(subscriptionHandler);

    // Return cleanup function
    return () => this.unsubscribe(channelName, eventName, subscriberId);
  }

  unsubscribe(channelName: string, eventName: string, subscriberId: string) {
    console.log(`🔌 [AblyManager] Unsubscribe: ${subscriberId} from ${channelName}:${eventName}`);
    
    const channelSub = this.channels.get(channelName);
    if (!channelSub) return;

    // Remove handler
    const eventHandlers = channelSub.eventHandlers.get(eventName);
    if (eventHandlers) {
      const index = eventHandlers.findIndex(h => h.id === subscriberId);
      if (index !== -1) {
        eventHandlers.splice(index, 1);
      }

      // If no more handlers for this event, unsubscribe from it
      if (eventHandlers.length === 0) {
        try {
          channelSub.channel.unsubscribe(eventName);
        } catch (error) {
          console.warn(`⚠️ [AblyManager] Error unsubscribing from ${eventName} on ${channelName}:`, error);
        }
        channelSub.eventHandlers.delete(eventName);
      }
    }

    channelSub.subscriberCount--;

    // If no more subscribers, detach from channel
    if (channelSub.subscriberCount <= 0) {
      console.log(`🗑️ [AblyManager] Removing channel: ${channelName}`);
      this.safeDetach(channelSub, channelName);
    }
  }

  onConnectionChange(handler: (isConnected: boolean) => void): () => void {
    this.connectionHandlers.add(handler);
    
    // Call immediately with current state
    handler(this.isConnected);
    
    return () => {
      this.connectionHandlers.delete(handler);
    };
  }

  getConnectionState(): boolean {
    return this.isConnected;
  }

  private async waitForChannelReady(channelSub: ChannelSubscription): Promise<void> {
    // Wait for any pending attach/detach operations
    if (channelSub.attachPromise) {
      try {
        await channelSub.attachPromise;
      } catch (error) {
        console.warn('⚠️ [AblyManager] Attach operation failed:', error);
      }
    }
    
    if (channelSub.detachPromise) {
      try {
        await channelSub.detachPromise;
      } catch (error) {
        console.warn('⚠️ [AblyManager] Detach operation failed:', error);
      }
    }
  }

  private async safeSubscribe(channelSub: ChannelSubscription, eventName: string) {
    try {
      // Wait for any pending operations to complete
      await this.waitForChannelReady(channelSub);
      
      // Check if we're in a detaching state
      if (channelSub.isDetaching) {
        console.warn(`⚠️ [AblyManager] Skipping subscribe to ${eventName}, channel is detaching`);
        return;
      }
      
      // Check channel state before subscribing
      const state = channelSub.channel.state;
      console.log(`🔍 [AblyManager] Channel state before subscribe to ${eventName}: ${state}`);
      
      // Handle different channel states
      if (state === 'failed') {
        console.warn(`⚠️ [AblyManager] Channel in failed state, skipping subscribe to ${eventName}`);
        return;
      }
      
      if (state === 'detached') {
        console.log(`🔄 [AblyManager] Channel detached, will attach before subscribing to ${eventName}`);
        // Don't manually attach, let Ably handle it during subscription
      }
      
      // Set attaching flag to prevent race conditions
      if (state === 'detached' || state === 'detaching') {
        channelSub.isAttaching = true;
      }
      
      // Subscribe with error handling for race conditions
      try {
        channelSub.channel.subscribe(eventName, (message: Ably.Message) => {
          const handlers = channelSub.eventHandlers.get(eventName) || [];
          handlers.forEach(({ handler }) => {
            try {
              handler(message.data);
            } catch (error) {
              console.error(`Error in event handler for ${eventName}:`, error);
            }
          });
        });
        
        console.log(`✅ [AblyManager] Successfully subscribed to ${eventName}`);
        
        // Clear attaching flag on success
        channelSub.isAttaching = false;
        
      } catch (subscribeError: any) {
        channelSub.isAttaching = false;
        throw subscribeError;
      }
      
    } catch (error: any) {
      // Handle specific Ably errors
      if (error?.message?.includes('superseded')) {
        console.warn(`⚠️ [AblyManager] Subscribe superseded for ${eventName}, operation will be handled by Ably`);
        // Don't retry immediately, let Ably handle the state transitions
        return;
      } else if (error?.message?.includes('detached')) {
        console.warn(`⚠️ [AblyManager] Channel detached during subscribe to ${eventName}`);
        // Don't retry, the channel will need to be reattached by a new subscription
        return;
      } else if (error?.message?.includes('attach')) {
        console.warn(`⚠️ [AblyManager] Attach operation conflict for ${eventName}, letting Ably handle it`);
        return;
      } else {
        console.error(`❌ [AblyManager] Subscribe error for ${eventName}:`, error);
        // For other errors, we can retry after a delay
        setTimeout(() => {
          if (!channelSub.isDetaching) {
            try {
              this.safeSubscribe(channelSub, eventName);
            } catch (retryError) {
              console.warn(`⚠️ [AblyManager] Retry failed for ${eventName}:`, retryError);
            }
          }
        }, 500);
      }
    }
  }

  private safeDetach(channelSub: ChannelSubscription, channelName: string) {
    // Prevent multiple detach operations
    if (channelSub.isDetaching) {
      console.log(`⏳ [AblyManager] Channel ${channelName} already detaching`);
      return;
    }

    channelSub.isDetaching = true;
    
    // Use a delayed cleanup approach to avoid race conditions
    const detachOperation = async () => {
      try {
        // Wait for any pending attach operation
        await this.waitForChannelReady(channelSub);
        
        // Check channel state before detaching
        const state = channelSub.channel.state;
        console.log(`🔍 [AblyManager] Channel ${channelName} state: ${state}`);
        
        if (state === 'detached' || state === 'failed') {
          console.log(`ℹ️ [AblyManager] Channel ${channelName} already in state: ${state}`);
          return;
        }

        // First, unsubscribe from all events to prevent new messages
        try {
          channelSub.eventHandlers.forEach((handlers, eventName) => {
            try {
              channelSub.channel.unsubscribe(eventName);
            } catch (unsubError) {
              console.warn(`⚠️ [AblyManager] Error unsubscribing from ${eventName}:`, unsubError);
            }
          });
        } catch (error) {
          console.warn(`⚠️ [AblyManager] Error during unsubscribe phase for ${channelName}:`, error);
        }
        
        // For graceful cleanup, we'll let Ably handle the detach naturally
        // instead of forcing it, which can cause race conditions
        if (state === 'attached' && !channelSub.isAttaching) {
          try {
            // Add a longer delay to ensure all operations have settled
            await new Promise(resolve => setTimeout(resolve, 100));
            
            // Final state check before attempting detach
            const finalState = channelSub.channel.state;
            if (finalState === 'attached') {
              // Use a promise-based approach for detach to handle it properly
              await new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                  reject(new Error('Detach timeout'));
                }, 5000);
                
                const onDetached = () => {
                  clearTimeout(timeout);
                  channelSub.channel.off('detached', onDetached);
                  channelSub.channel.off('failed', onFailed);
                  resolve();
                };
                
                const onFailed = (error: any) => {
                  clearTimeout(timeout);
                  channelSub.channel.off('detached', onDetached);
                  channelSub.channel.off('failed', onFailed);
                  reject(error);
                };
                
                channelSub.channel.on('detached', onDetached);
                channelSub.channel.on('failed', onFailed);
                
                try {
                  channelSub.channel.detach();
                } catch (detachError) {
                  clearTimeout(timeout);
                  channelSub.channel.off('detached', onDetached);
                  channelSub.channel.off('failed', onFailed);
                  reject(detachError);
                }
              });
              
              console.log(`✅ [AblyManager] Successfully detached channel: ${channelName}`);
            } else {
              console.log(`ℹ️ [AblyManager] Channel ${channelName} state changed to ${finalState}, skipping detach`);
            }
          } catch (detachError: any) {
            // Handle specific Ably detach errors gracefully
            if (detachError?.message?.includes('superseded')) {
              console.warn(`⚠️ [AblyManager] Detach superseded for ${channelName}, channel will be cleaned up naturally`);
            } else if (detachError?.message?.includes('detached')) {
              console.warn(`⚠️ [AblyManager] Channel ${channelName} already detached`);
            } else if (detachError?.message?.includes('timeout')) {
              console.warn(`⚠️ [AblyManager] Detach timeout for ${channelName}, proceeding with cleanup`);
            } else {
              console.warn(`⚠️ [AblyManager] Detach failed for ${channelName}, continuing with cleanup:`, detachError);
            }
          }
        } else {
          console.log(`ℹ️ [AblyManager] Skipping detach for channel ${channelName} in state: ${state}, isAttaching: ${channelSub.isAttaching}`);
        }
      } catch (error) {
        console.warn(`⚠️ [AblyManager] Error during detach operation for ${channelName}:`, error);
      } finally {
        channelSub.isDetaching = false;
        channelSub.detachPromise = undefined;
        // Clean up our internal state regardless of detach success/failure
        this.channels.delete(channelName);
        this.pausedSubscriptions.delete(channelName);
        console.log(`🧹 [AblyManager] Cleaned up internal state for channel: ${channelName}`);
      }
    };

    channelSub.detachPromise = detachOperation();
  }

  // Debug method to see current subscriptions
  getDebugInfo() {
    const info: any = {
      isConnected: this.isConnected,
      isTabVisible: this.isTabVisible,
      totalChannels: this.channels.size,
      pausedChannels: Array.from(this.pausedSubscriptions.entries()).filter(([_, isPaused]) => isPaused).length,
      channels: {}
    };

    this.channels.forEach((channelSub, channelName) => {
      const isPaused = this.pausedSubscriptions.get(channelName) || false;
      info.channels[channelName] = {
        subscriberCount: channelSub.subscriberCount,
        isPaused,
        events: {}
      };

      channelSub.eventHandlers.forEach((handlers, eventName) => {
        info.channels[channelName].events[eventName] = handlers.map(h => h.id);
      });
    });

    return info;
  }
}

export const ablyManager = AblyConnectionManager.getInstance();

// Hook for components to use
export const useAblyConnection = () => {
  return {
    isConnected: ablyManager.getConnectionState(),
    subscribe: ablyManager.subscribe.bind(ablyManager),
    onConnectionChange: ablyManager.onConnectionChange.bind(ablyManager),
    getDebugInfo: ablyManager.getDebugInfo.bind(ablyManager)
  };
};

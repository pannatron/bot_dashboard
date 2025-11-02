import * as Ably from 'ably';

// Lazy initialization of client-side Ably instance
let _ablyClient: Ably.Realtime | null = null;

export const getAblyClient = (): Ably.Realtime => {
  if (!_ablyClient) {
    // Only initialize in browser environment
    if (typeof window !== 'undefined') {
      try {
        _ablyClient = new Ably.Realtime({
          key: process.env.NEXT_PUBLIC_ABLY_SUBSCRIBE_KEY!,
          environment: 'production',
          // Use multiple transports with fallback
          transports: ['web_socket', 'xhr_polling'],
          // Connection options for better stability
          autoConnect: false,
          disconnectedRetryTimeout: 15000,
          suspendedRetryTimeout: 30000,
          // WebSocket specific options
          closeOnUnload: true,
          queueMessages: true,
          echoMessages: false,
          // Add connection recovery
          recover: (lastConnectionDetails, cb) => {
            // Allow recovery for up to 2 minutes
            cb(true);
          },
        });

        // Add error handling for WebSocket issues
        _ablyClient.connection.on('failed', (stateChange) => {
          console.error('Ably connection failed:', stateChange.reason);
          // Try to recover by creating a new client instance
          if (stateChange.reason?.message?.includes('bufferUtil') || 
              stateChange.reason?.message?.includes('mask is not a function')) {
            console.log('Detected WebSocket buffer issue, recreating client...');
            _ablyClient = null;
            // Retry with polling transport only
            setTimeout(() => {
              try {
                _ablyClient = new Ably.Realtime({
                  key: process.env.NEXT_PUBLIC_ABLY_SUBSCRIBE_KEY!,
                  environment: 'production',
                  transports: ['xhr_polling'], // Fallback to polling
                  autoConnect: true,
                });
              } catch (error) {
                console.error('Failed to create fallback Ably client:', error);
              }
            }, 1000);
          }
        });

        _ablyClient.connection.on('disconnected', (stateChange) => {
          console.warn('Ably connection disconnected:', stateChange.reason);
        });

        _ablyClient.connection.on('suspended', (stateChange) => {
          console.warn('Ably connection suspended:', stateChange.reason);
        });

      } catch (error) {
        console.error('Failed to initialize Ably client:', error);
        throw error;
      }
    } else {
      throw new Error('Ably client can only be initialized in browser environment');
    }
  }
  return _ablyClient;
};

// Legacy export for backward compatibility
export const ablyClient = {
  get channels() {
    return getAblyClient().channels;
  },
  get connection() {
    return getAblyClient().connection;
  }
};

// Channel and event names (keeping the same structure as Pusher)
export const AUCTION_CHANNEL_PREFIX = 'auction-';
export const AUCTIONS_CHANNEL = 'auctions';
export const BID_EVENT = 'new-bid';
export const AUCTION_UPDATE_EVENT = 'auction-updated';
export const AUCTION_STATUS_UPDATE_EVENT = 'auction-status-updated';

// Helper function to get the channel name for a specific auction
export const getAuctionChannelName = (auctionId: string) => `${AUCTION_CHANNEL_PREFIX}${auctionId}`;

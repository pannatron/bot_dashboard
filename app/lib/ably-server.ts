import * as Ably from 'ably';

// Server-side Ably instance (using root key for publishing)
export const ablyServer = new Ably.Realtime({
  key: process.env.ABLY_ROOT_KEY!,
});

// Re-export constants for convenience
export {
  AUCTION_CHANNEL_PREFIX,
  AUCTIONS_CHANNEL,
  BID_EVENT,
  AUCTION_UPDATE_EVENT,
  AUCTION_STATUS_UPDATE_EVENT,
  getAuctionChannelName
} from './ably';

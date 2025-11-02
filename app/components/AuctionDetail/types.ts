export interface AuctionDetailProps {
  auctionId: string;
}

export interface Auction {
  _id: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  currentPrice: number;
  startTime: string;
  endTime: string;
  seller: {
    _id: string;
    username?: string;
    name?: string;
    subscriptionPlan?: 'basic' | 'pro' | 'elite';
  };
  bakugan: {
    _id: string;
    names: string[];
    element: string;
    size: string;
    specialProperties?: string;
    series?: string;
    currentPrice?: number;
    imageUrl?: string;
  };
  bids: Bid[];
  winner?: {
    _id: string;
    username?: string;
    name?: string;
  };
}

export interface Bid {
  _id?: string;
  amount: number;
  timestamp: string | Date;
  user: {
    id?: string;
    _id?: string;
    username?: string;
    name?: string;
  };
}

export interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface BiddingState {
  bidAmount: number;
  bidError: string | null;
  bidSuccess: boolean;
  isSubmitting: boolean;
}

export interface AnimationState {
  newBidReceived: boolean;
  isOutbid: boolean;
  previousBidder: string | null;
  latestBid: any | null; // Use any to handle different bid formats from Pusher
}

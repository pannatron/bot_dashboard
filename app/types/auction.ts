export interface Bid {
  user: {
    _id: string;
    username: string;
    name?: string;
    image?: string;
  };
  amount: number;
  timestamp: Date;
}

export interface Auction {
  _id: string;
  bakugan: {
    _id: string;
    names: string[];
    imageUrl?: string;
    element: string;
    size: string;
    currentPrice: number;
  };
  seller: {
    _id: string;
    username: string;
    name?: string;
    image?: string;
    subscriptionPlan?: 'free' | 'pro' | 'elite';
  };
  startingPrice: number;
  currentPrice: number;
  startTime: string;
  endTime: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  bids: Bid[];
  winner?: {
    _id: string;
    username: string;
    name?: string;
    image?: string;
  };
}

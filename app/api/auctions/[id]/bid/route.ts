import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Auction, { IBid } from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan'; // Import Bakugan model to register schema
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { ablyServer, AUCTIONS_CHANNEL, BID_EVENT, AUCTION_UPDATE_EVENT, getAuctionChannelName } from '@/app/lib/ably-server';

// POST /api/auctions/[id]/bid - Place a bid on an auction
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();
    
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !session.user || !session.user.id) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const auction = await Auction.findById(params.id).populate('bakugan');
    if (!auction) {
      return NextResponse.json(
        { error: 'Auction not found' },
        { status: 404 }
      );
    }
    
    // Check if auction is active
    if (auction.status !== 'active') {
      return NextResponse.json(
        { error: 'Auction is not active' },
        { status: 400 }
      );
    }
    
    // Check if auction has ended
    const now = new Date();
    if (now > auction.endTime) {
      return NextResponse.json(
        { error: 'Auction has ended' },
        { status: 400 }
      );
    }
    
    // Get bid amount from request
    const data = await request.json();
    const bidAmount = parseFloat(data.amount);
    
    // Validate bid amount
    if (!bidAmount || isNaN(bidAmount)) {
      return NextResponse.json(
        { error: 'Invalid bid amount' },
        { status: 400 }
      );
    }
    
    // Check if bid is higher than current price (with small tolerance for floating point precision)
    const minimumBid = auction.currentPrice + 0.01;
    if (bidAmount < minimumBid) {
      return NextResponse.json(
        { error: `Bid must be at least ฿${minimumBid.toFixed(2)} (current price + ฿0.01)` },
        { status: 400 }
      );
    }
    
    // Check if user is not the seller
    if (auction.seller.toString() === session.user.id) {
      return NextResponse.json(
        { error: 'You cannot bid on your own auction' },
        { status: 400 }
      );
    }
    
    // Check user's KYC status
    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    if (user.kycStatus !== 'approved') {
      return NextResponse.json(
        { error: 'KYC verification required. Please complete your KYC verification before placing bids.' },
        { status: 403 }
      );
    }
    
    // Check if this is the user's first bid on this auction
    const userPreviousBids = (auction.bids || []).filter((bid: IBid) => bid.user.toString() === session.user!.id);
    const isFirstBid = userPreviousBids.length === 0;
    
    let depositAmount = 0;
    let depositPaid = false;
    
    if (isFirstBid) {
      // Calculate 10% deposit for first-time bidders
      depositAmount = bidAmount * 0.1;
      
      // Check if user has sufficient balance for deposit
      if (user.balance < depositAmount) {
        return NextResponse.json(
          { error: `Insufficient balance for deposit. You need ฿${depositAmount.toFixed(2)} deposit (10% of bid amount) but only have ฿${user.balance.toFixed(2)}` },
          { status: 400 }
        );
      }
      
      // Deduct deposit from user balance
      const deductSuccess = user.deductBalance(depositAmount);
      if (!deductSuccess) {
        return NextResponse.json(
          { error: 'Failed to deduct deposit from balance' },
          { status: 400 }
        );
      }
      
      await user.save();
      depositPaid = true;
      
      // Initialize deposits array if it doesn't exist
      if (!auction.deposits) {
        auction.deposits = [];
      }
      
      // Create deposit record in auction
      auction.deposits.push({
        user: session.user.id,
        amount: depositAmount,
        bidAmount: bidAmount,
        status: 'paid',
        createdAt: now
      });
      
      // Create transaction record for deposit
      const depositTransaction = new Transaction({
        user: session.user.id,
        type: 'bid_deposit',
        amount: depositAmount,
        status: 'completed',
        description: `Bid deposit for auction ${auction._id} - ${auction.bakugan?.names?.en || auction.bakugan?.names?.th || 'Bakugan'}`,
        auction: auction._id,
        metadata: {
          bidAmount: bidAmount,
          depositPercentage: 10
        },
        completedAt: now
      });
      
      await depositTransaction.save();
    }
    
    // Initialize bids array if it doesn't exist
    if (!auction.bids) {
      auction.bids = [];
    }
    
    // Get previous bidder information for outbid notifications
    let previousBidder = null;
    let previousBidAmount = auction.currentPrice;
    
    if (auction.bids.length > 0) {
      const lastBid = auction.bids[0]; // Most recent bid
      previousBidder = await User.findById(lastBid.user).select('_id username name');
      previousBidAmount = lastBid.amount;
    }
    
    // Create new bid object
    const newBid = {
      user: session.user.id,
      amount: bidAmount,
      timestamp: now,
      depositPaid: depositPaid,
      depositAmount: depositAmount
    };
    
    // Add bid to auction
    auction.bids.unshift(newBid); // Add to beginning for latest first
    
    // Update current price
    auction.currentPrice = bidAmount;
    
    await auction.save();
    
    // Note: We don't create a transaction record for the bid itself
    // Only the deposit transaction is created above for first-time bidders
    // Bid information is stored in the auction.bids array
    
    // Emit Ably events for real-time updates
    try {
      const auctionChannelName = getAuctionChannelName(params.id);
      
      // Create optimized auction data (only essential fields to reduce payload size)
      const optimizedAuctionData = {
        _id: auction._id,
        currentPrice: auction.currentPrice,
        status: auction.status,
        endTime: auction.endTime,
        startTime: auction.startTime,
        bidCount: auction.bids?.length || 0,
        bakugan: auction.bakugan ? {
          _id: auction.bakugan._id,
          names: auction.bakugan.names,
          imageUrl: auction.bakugan.imageUrl,
          element: auction.bakugan.element,
          size: auction.bakugan.size
        } : null
      };
      
      // Create optimized bid data for the event
      const bidEventData = {
        auctionId: params.id,
        bid: {
          user: {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email
          },
          amount: bidAmount,
          timestamp: now,
          depositPaid: depositPaid,
          depositAmount: depositAmount
        },
        currentPrice: bidAmount,
        auction: optimizedAuctionData,
        previousBidder: previousBidder ? {
          _id: previousBidder._id,
          name: previousBidder.name,
          username: previousBidder.username
        } : null,
        previousBidAmount: previousBidAmount
      };
      
      // Create optimized update event data
      const updateEventData = {
        auctionId: params.id,
        currentPrice: bidAmount,
        bidCount: auction.bids?.length || 0,
        status: auction.status,
        endTime: auction.endTime
      };
      
      // Create optimized bids data (only last 10 bids to reduce payload)
      const recentBids = auction.bids?.slice(0, 10).map((bid: IBid) => ({
        user: bid.user,
        amount: bid.amount,
        timestamp: bid.timestamp,
        depositPaid: bid.depositPaid,
        depositAmount: bid.depositAmount
      })) || [];
      
      // Get channels
      const auctionChannel = ablyServer.channels.get(auctionChannelName);
      const auctionsChannel = ablyServer.channels.get(AUCTIONS_CHANNEL);
      
      // Emit to the auction-specific channel (for auction detail pages)
      await auctionChannel.publish(BID_EVENT, {
        user: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email
        },
        amount: bidAmount,
        timestamp: now,
        depositPaid: depositPaid,
        depositAmount: depositAmount
      });
      
      await auctionChannel.publish(AUCTION_UPDATE_EVENT, {
        currentPrice: bidAmount,
        bids: recentBids,
        bidCount: auction.bids?.length || 0,
        status: auction.status
      });
      
      // Also emit to the global auctions channel (for live navigation and outbid notifications)
      await auctionsChannel.publish(BID_EVENT, bidEventData);
      await auctionsChannel.publish(AUCTION_UPDATE_EVENT, updateEventData);
      
    } catch (ablyError) {
      console.error('Ably error when emitting bid event:', ablyError);
      // Continue even if Ably emission fails
    }
    
    return NextResponse.json({
      message: isFirstBid ? 
        `Bid placed successfully with ฿${depositAmount.toFixed(2)} deposit deducted` : 
        'Bid placed successfully',
      currentPrice: auction.currentPrice,
      depositPaid: depositPaid,
      depositAmount: depositAmount
    });
  } catch (error: any) {
    console.error('Error placing bid:', error);
    return NextResponse.json(
      { error: 'Failed to place bid', details: error.message },
      { status: 500 }
    );
  }
}

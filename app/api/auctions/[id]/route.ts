import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan'; // Import Bakugan model to register schema
import User from '@/app/lib/models/User'; // Import User model to register schema
import PriceHistory from '@/app/lib/models/PriceHistory';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { ablyServer, getAuctionChannelName, AUCTION_UPDATE_EVENT } from '@/app/lib/ably-server';
import { checkAuctionStatus } from '@/app/lib/auction-status-updater';
import mongoose from 'mongoose';

// GET /api/auctions/[id] - Get a specific auction by ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();
    
    let auction = await Auction.findById(params.id)
      .populate('bakugan', 'names imageUrl element size currentPrice series specialProperties')
      .populate('seller', 'username name image subscriptionPlan')
      .populate('winner', 'username name image')
      .populate('bids.user', 'username name image');
    
    if (!auction) {
      return NextResponse.json(
        { error: 'Auction not found' },
        { status: 404 }
      );
    }

    // Check and update auction status if needed (real-time update)
    try {
      await checkAuctionStatus(params.id);
      // Refetch auction after potential status update
      const updatedAuction = await Auction.findById(params.id)
        .populate('bakugan', 'names imageUrl element size currentPrice series specialProperties')
        .populate('seller', 'username name image subscriptionPlan')
        .populate('winner', 'username name image')
        .populate('bids.user', 'username name image');
      
      if (updatedAuction) {
        auction = updatedAuction;
      }
    } catch (statusUpdateError) {
      console.error('Error checking auction status:', statusUpdateError);
      // Continue with original auction if status check fails
    }

    // Get the latest price from price history for this bakugan
    if (auction.bakugan && auction.bakugan._id) {
      try {
        const latestPriceHistory = await PriceHistory.findOne({
          bakuganId: auction.bakugan._id
        })
        .sort({ timestamp: -1, _id: -1 })
        .select('price timestamp');

        // If we found a price history entry, update the bakugan's currentPrice
        if (latestPriceHistory) {
          auction.bakugan.currentPrice = latestPriceHistory.price;
        }
      } catch (priceHistoryError) {
        console.error('Error fetching latest price history:', priceHistoryError);
        // Continue with the original currentPrice if price history fetch fails
      }
    }
    
    return NextResponse.json(auction);
  } catch (error: any) {
    console.error('Error fetching auction:', error);
    return NextResponse.json(
      { error: 'Failed to fetch auction', details: error.message },
      { status: 500 }
    );
  }
}

// PATCH /api/auctions/[id] - Update auction status
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();
    
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const auction = await Auction.findById(params.id);
    if (!auction) {
      return NextResponse.json(
        { error: 'Auction not found' },
        { status: 404 }
      );
    }
    
    // Only allow the seller or admin to update the auction
    if (auction.seller.toString() !== session.user.id && !session.user.isAdmin) {
      return NextResponse.json(
        { error: 'Not authorized to update this auction' },
        { status: 403 }
      );
    }
    
    const data = await request.json();
    
    // Only allow updating specific fields
    if (data.status) {
      auction.status = data.status;
    }
    
    await auction.save();
    
    // Emit Ably event for auction status update
    try {
      const channelName = getAuctionChannelName(params.id);
      const auctionChannel = ablyServer.channels.get(channelName);
      
      // Determine additional data based on status
      let eventData: any = {
        status: auction.status,
      };
      
      if (data.status === 'completed' && auction.bids.length > 0) {
        // Determine the winner (highest bidder)
        const highestBid = auction.bids.reduce((prev: any, current: any) => 
          (prev.amount > current.amount) ? prev : current
        );
        
        eventData.winner = highestBid.user;
      }
      
      // Emit auction update event
      await auctionChannel.publish(AUCTION_UPDATE_EVENT, eventData);
    } catch (ablyError) {
      console.error('Ably error when emitting auction update event:', ablyError);
      // Continue even if Ably emission fails
    }
    
    return NextResponse.json(auction);
  } catch (error: any) {
    console.error('Error updating auction:', error);
    return NextResponse.json(
      { error: 'Failed to update auction', details: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/auctions/[id] - Cancel an auction
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();
    
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const auction = await Auction.findById(params.id);
    if (!auction) {
      return NextResponse.json(
        { error: 'Auction not found' },
        { status: 404 }
      );
    }
    
    // Only allow the seller or admin to cancel the auction
    if (auction.seller.toString() !== session.user.id && !session.user.isAdmin) {
      return NextResponse.json(
        { error: 'Not authorized to cancel this auction' },
        { status: 403 }
      );
    }
    
    // Only allow cancellation if the auction is pending or active
    if (auction.status !== 'pending' && auction.status !== 'active') {
      return NextResponse.json(
        { error: 'Cannot cancel a completed auction' },
        { status: 400 }
      );
    }
    
    // Update status to cancelled instead of deleting
    auction.status = 'cancelled';
    await auction.save();
    
    // Emit Ably event for auction cancellation
    try {
      const channelName = getAuctionChannelName(params.id);
      const auctionChannel = ablyServer.channels.get(channelName);
      
      // Emit auction update event with cancelled status
      await auctionChannel.publish(AUCTION_UPDATE_EVENT, {
        status: 'cancelled'
      });
    } catch (ablyError) {
      console.error('Ably error when emitting auction cancellation event:', ablyError);
      // Continue even if Ably emission fails
    }
    
    return NextResponse.json({ message: 'Auction cancelled successfully' });
  } catch (error: any) {
    console.error('Error cancelling auction:', error);
    return NextResponse.json(
      { error: 'Failed to cancel auction', details: error.message },
      { status: 500 }
    );
  }
}

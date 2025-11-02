import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan'; // Import Bakugan model to register schema
import User from '@/app/lib/models/User'; // Import User model to register schema
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { updateAuctionStatusIfNeeded } from '@/app/lib/auction-status-updater';

// GET /api/auctions/my-bids - Get active auctions where current user has placed bids
export async function GET(request: NextRequest) {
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

    const userId = session.user.id;
    
    // Update auction statuses if needed (real-time update)
    try {
      await updateAuctionStatusIfNeeded();
    } catch (statusUpdateError) {
      console.error('Error updating auction statuses:', statusUpdateError);
      // Continue even if status update fails
    }
    
    // Find active auctions where the user has placed bids
    const auctions = await Auction.find({
      status: 'active',
      'bids.user': userId
    })
      .populate('bakugan', 'names imageUrl element size currentPrice series')
      .populate('seller', 'username name image subscriptionPlan')
      .populate({
        path: 'bids.user',
        select: 'username name image',
        options: { limit: 5 } // Only populate last 5 bids for performance
      })
      .sort({ 
        'seller.subscriptionPlan': -1, // Elite first, then pro, then basic
        createdAt: -1 
      })
      .lean(); // Use lean() for better performance
    
    // Filter and sort bids to show most recent first
    const auctionsWithSortedBids = auctions.map(auction => ({
      ...auction,
      bids: auction.bids
        .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 5) // Keep only the 5 most recent bids
    }));
    
    return NextResponse.json({
      auctions: auctionsWithSortedBids,
      total: auctionsWithSortedBids.length
    });
  } catch (error: any) {
    console.error('Error fetching user bidded auctions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch bidded auctions', details: error.message },
      { status: 500 }
    );
  }
}

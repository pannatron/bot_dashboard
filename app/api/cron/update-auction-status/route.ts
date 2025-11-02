import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan'; // Import Bakugan model to register schema
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';
import { ablyServer, AUCTIONS_CHANNEL, AUCTION_STATUS_UPDATE_EVENT, getAuctionChannelName, AUCTION_UPDATE_EVENT } from '@/app/lib/ably-server';

// Function to process 10% refunds for losing bidders
async function processLossRefunds(auctionIds: string[]) {
  try {
    for (const auctionId of auctionIds) {
      const auction = await Auction.findById(auctionId).populate('bakugan');
      if (!auction || !auction.bids || auction.bids.length === 0) {
        continue;
      }

      // Find the highest bid (winner)
      const highestBid = auction.bids.reduce((max: any, bid: any) => 
        bid.amount > max.amount ? bid : max
      );

      // Get all losing bidders (excluding the winner)
      const losingBidders = auction.bids.filter((bid: any) => 
        bid.user.toString() !== highestBid.user.toString()
      );

      // Process refunds for each losing bidder
      for (const bid of losingBidders) {
        try {
          // Find the user
          const user = await User.findById(bid.user);
          if (!user) continue;

          // Check if refund already exists for this user and auction
          const existingRefund = await Transaction.findOne({
            user: user._id,
            type: 'bid_loss_refund',
            auction: auction._id
          });

          if (existingRefund) {
            console.log(`Refund already processed for user ${user._id} in auction ${auction._id}`);
            continue;
          }

          // Calculate 10% refund of their bid amount
          const refundAmount = bid.amount * 0.1;

          try {
            // Add refund to user balance
            user.addBalance(refundAmount);
            await user.save();

            // Create transaction record with try-catch for duplicate handling
            const transaction = new Transaction({
              user: user._id,
              type: 'bid_loss_refund',
              amount: refundAmount,
              status: 'completed',
              description: `คืนเงิน 10% จากการไม่ชนะประมูล ${auction.bakugan?.name || 'Bakugan'}`,
              auction: auction._id,
              metadata: {
                bidAmount: bid.amount,
                depositPercentage: 10
              },
              completedAt: new Date()
            });

            await transaction.save();
          } catch (saveError: any) {
            // Handle duplicate key error (E11000)
            if (saveError.code === 11000) {
              console.log(`Duplicate refund transaction prevented for user ${user._id} in auction ${auction._id}`);
              // Revert the balance addition since transaction wasn't saved
              user.addBalance(-refundAmount);
              await user.save();
              continue;
            }
            throw saveError;
          }

          console.log(`Processed 10% refund for user ${user._id}: ฿${refundAmount.toFixed(2)}`);
        } catch (error) {
          console.error(`Error processing refund for bid ${bid._id}:`, error);
        }
      }

      // Set winner in auction
      if (highestBid) {
        await Auction.findByIdAndUpdate(auction._id, { 
          winner: highestBid.user 
        });
      }
    }
  } catch (error) {
    console.error('Error processing loss refunds:', error);
  }
}

// This endpoint should be called by a cron job to update auction statuses
export async function POST(request: NextRequest) {
  try {
    // Verify the request is from a cron job (you can add authentication here)
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    
    // Allow requests without auth in development or if CRON_SECRET is not set
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    
    const now = new Date();
    
    // Get auctions that need to be updated before updating them
    const pendingAuctions = await Auction.find({
      status: 'pending',
      startTime: { $lte: now }
    }).select('_id');
    
    const activeAuctions = await Auction.find({
      status: 'active',
      endTime: { $lte: now }
    }).select('_id');
    
    // Update pending auctions to active if start time has passed
    const pendingToActive = await Auction.updateMany(
      {
        status: 'pending',
        startTime: { $lte: now }
      },
      {
        $set: { status: 'active' }
      }
    );
    
    // Process refunds for completed auctions before updating status
    if (activeAuctions.length > 0) {
      const activeAuctionIds = activeAuctions.map(auction => auction._id.toString());
      await processLossRefunds(activeAuctionIds);
    }

    // Update active auctions to completed if end time has passed
    const activeToCompleted = await Auction.updateMany(
      {
        status: 'active',
        endTime: { $lte: now }
      },
      {
        $set: { status: 'completed' }
      }
    );
    
    console.log(`Updated ${pendingToActive.modifiedCount} auctions from pending to active`);
    console.log(`Updated ${activeToCompleted.modifiedCount} auctions from active to completed`);
    
    // Send Ably events if any auctions were updated
    if (pendingToActive.modifiedCount > 0 || activeToCompleted.modifiedCount > 0) {
      try {
        // Get channels
        const auctionsChannel = ablyServer.channels.get(AUCTIONS_CHANNEL);
        
        // Send general auction status update event
        await auctionsChannel.publish(AUCTION_STATUS_UPDATE_EVENT, {
          pendingToActive: pendingToActive.modifiedCount,
          activeToCompleted: activeToCompleted.modifiedCount,
          timestamp: now.toISOString()
        });
        
        // Send specific auction update events for pending to active
        for (const auction of pendingAuctions) {
          const channelName = getAuctionChannelName(auction._id.toString());
          const auctionChannel = ablyServer.channels.get(channelName);
          await auctionChannel.publish(AUCTION_UPDATE_EVENT, {
            status: 'active',
            timestamp: now.toISOString()
          });
        }
        
        // Send specific auction update events for active to completed
        for (const auction of activeAuctions) {
          const channelName = getAuctionChannelName(auction._id.toString());
          const auctionChannel = ablyServer.channels.get(channelName);
          await auctionChannel.publish(AUCTION_UPDATE_EVENT, {
            status: 'completed',
            timestamp: now.toISOString()
          });
        }
        
        console.log('Ably events sent successfully');
      } catch (ablyError) {
        console.error('Failed to send Ably event:', ablyError);
        // Don't fail the entire operation if Ably fails
      }
    }
    
    return NextResponse.json({
      success: true,
      pendingToActive: pendingToActive.modifiedCount,
      activeToCompleted: activeToCompleted.modifiedCount,
      timestamp: now.toISOString()
    });
    
  } catch (error: any) {
    console.error('Error updating auction status:', error);
    return NextResponse.json(
      { error: 'Failed to update auction status', details: error.message },
      { status: 500 }
    );
  }
}

// GET method for manual testing
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    
    const now = new Date();
    
    // Get counts without updating
    const pendingCount = await Auction.countDocuments({
      status: 'pending',
      startTime: { $lte: now }
    });
    
    const activeExpiredCount = await Auction.countDocuments({
      status: 'active',
      endTime: { $lte: now }
    });
    
    return NextResponse.json({
      pendingToActivate: pendingCount,
      activeToComplete: activeExpiredCount,
      timestamp: now.toISOString()
    });
    
  } catch (error: any) {
    console.error('Error checking auction status:', error);
    return NextResponse.json(
      { error: 'Failed to check auction status', details: error.message },
      { status: 500 }
    );
  }
}

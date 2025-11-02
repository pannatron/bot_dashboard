import connectDB from '@/app/lib/mongodb';
import Auction from '@/app/lib/models/Auction';
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';
import PostAuction from '@/app/lib/models/PostAuction';
import { ablyServer, getAuctionChannelName, AUCTION_UPDATE_EVENT } from '@/app/lib/ably-server';

// Function to create post-auction record
async function createPostAuctionRecord(auction: any) {
  try {
    // Only create if auction has a winner
    if (!auction.winner) {
      console.log(`No winner for auction ${auction._id}, skipping post-auction creation`);
      return;
    }

    // Check if post-auction already exists
    const existingPostAuction = await PostAuction.findOne({ auction: auction._id });
    if (existingPostAuction) {
      console.log(`Post-auction already exists for auction ${auction._id}`);
      return;
    }

    // Create payment deadline (24 hours from now)
    const paymentDeadline = new Date();
    paymentDeadline.setHours(paymentDeadline.getHours() + 24);

    const postAuction = new PostAuction({
      auction: auction._id,
      buyer: auction.winner,
      seller: auction.seller,
      paymentDeadline,
      status: 'payment_pending',
      messages: []
    });

    await postAuction.save();
    console.log(`Created post-auction record for auction ${auction._id}`);
  } catch (error) {
    console.error(`Error creating post-auction record for auction ${auction._id}:`, error);
  }
}

// Function to process deposit refunds for losing bidders
async function processLossRefunds(auction: any) {
  try {
    if (!auction.bids || auction.bids.length === 0) {
      return;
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

        // Only refund if they paid a deposit
        if (!bid.depositPaid || !bid.depositAmount) {
          continue;
        }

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

        const refundAmount = bid.depositAmount; // 100% of deposit amount

        try {
          // Add refund to user balance
          user.addBalance(refundAmount);
          await user.save();

          // Update deposit status in auction
          const userDeposit = auction.deposits?.find((deposit: any) => 
            deposit.user.toString() === bid.user.toString()
          );
          if (userDeposit) {
            userDeposit.status = 'refunded';
          }

          // Create transaction record with try-catch for duplicate handling
          const transaction = new Transaction({
            user: user._id,
            type: 'bid_loss_refund',
            amount: refundAmount,
            status: 'completed',
            description: `Deposit refund from unsuccessful bid - ${auction.bakugan?.names?.en || auction.bakugan?.names?.th || 'Bakugan'}`,
            auction: auction._id,
            metadata: {
              bidAmount: bid.amount,
              originalDepositAmount: bid.depositAmount,
              refundAmount: refundAmount,
              refundPercentage: 100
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

        console.log(`Processed deposit refund for user ${user._id}: ฿${refundAmount.toFixed(2)}`);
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

  } catch (error) {
    console.error('Error processing loss refunds:', error);
  }
}

export async function updateAuctionStatusIfNeeded(auctionId?: string) {
  try {
    await connectDB();
    
    const now = new Date();
    let query: any = {};
    
    // If specific auction ID is provided, check only that auction
    if (auctionId) {
      query._id = auctionId;
    }
    
    // Find auctions that need status updates
    const pendingAuctions = await Auction.find({
      ...query,
      status: 'pending',
      startTime: { $lte: now }
    });
    
    const activeAuctions = await Auction.find({
      ...query,
      status: 'active',
      endTime: { $lte: now }
    });
    
    let updatedAuctions: any[] = [];
    
    // Update pending to active
    for (const auction of pendingAuctions) {
      await Auction.findByIdAndUpdate(auction._id, { status: 'active' });
      updatedAuctions.push({ ...auction.toObject(), status: 'active' });
      
      // Send Ably event
      try {
        const channelName = getAuctionChannelName(auction._id.toString());
        await ablyServer.channels.get(channelName).publish(AUCTION_UPDATE_EVENT, {
          status: 'active',
          timestamp: now.toISOString()
        });
      } catch (ablyError) {
        console.error('Failed to send Ably event:', ablyError);
      }
    }
    
    // Update active to completed
    for (const auction of activeAuctions) {
      // Process refunds for losing bidders before updating status
      await processLossRefunds(auction);
      
      // Save the auction with updated deposit statuses
      await auction.save();
      
      // Get the updated auction with winner information
      const updatedAuction = await Auction.findByIdAndUpdate(
        auction._id, 
        { status: 'completed' },
        { new: true }
      );
      
      // Create post-auction record if there's a winner
      if (updatedAuction) {
        await createPostAuctionRecord(updatedAuction);
      }
      
      updatedAuctions.push({ ...auction.toObject(), status: 'completed' });
      
      // Send Ably event
      try {
        const channelName = getAuctionChannelName(auction._id.toString());
        await ablyServer.channels.get(channelName).publish(AUCTION_UPDATE_EVENT, {
          status: 'completed',
          timestamp: now.toISOString()
        });
      } catch (ablyError) {
        console.error('Failed to send Ably event:', ablyError);
      }
    }
    
    return {
      success: true,
      updatedCount: updatedAuctions.length,
      updatedAuctions
    };
    
  } catch (error: any) {
    console.error('Error updating auction status:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

export async function checkAuctionStatus(auctionId: string) {
  try {
    await connectDB();
    
    const auction = await Auction.findById(auctionId);
    if (!auction) {
      return { success: false, error: 'Auction not found' };
    }
    
    const now = new Date();
    let needsUpdate = false;
    let newStatus = auction.status;
    
    // Check if status needs to be updated
    if (auction.status === 'pending' && auction.startTime <= now) {
      newStatus = 'active';
      needsUpdate = true;
    } else if (auction.status === 'active' && auction.endTime <= now) {
      newStatus = 'completed';
      needsUpdate = true;
    }
    
    if (needsUpdate) {
      await updateAuctionStatusIfNeeded(auctionId);
      return {
        success: true,
        updated: true,
        oldStatus: auction.status,
        newStatus
      };
    }
    
    return {
      success: true,
      updated: false,
      currentStatus: auction.status
    };
    
  } catch (error: any) {
    console.error('Error checking auction status:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';
import { ablyServer } from '@/app/lib/ably-server';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const postAuction = await PostAuction.findById(params.id)
      .populate({
        path: 'auction',
        populate: {
          path: 'bakugan',
          model: 'Bakugan'
        }
      })
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .populate('messages.sender', 'name email');

    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    // Check if user is buyer or seller
    const userId = session.user.id;
    if (postAuction.buyer._id.toString() !== userId && postAuction.seller._id.toString() !== userId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    return NextResponse.json({ postAuction });
  } catch (error) {
    console.error('Error fetching post-auction:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  let requestBody: any = {};
  
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    requestBody = await request.json();
    const { action, trackingNumber, packagingVideoUrl, disputeReason, disputeEvidence, disputeVideos } = requestBody;

    await connectDB();

    const postAuction = await PostAuction.findById(params.id);
    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    const userId = session.user.id;

    switch (action) {
      case 'confirm_payment':
        // Only buyer can confirm payment
        if (postAuction.buyer.toString() !== userId) {
          return NextResponse.json({ error: 'Only buyer can confirm payment' }, { status: 403 });
        }
        if (postAuction.status !== 'payment_pending') {
          return NextResponse.json({ error: 'Invalid status for payment confirmation' }, { status: 400 });
        }

        // Get auction details with full auction data including deposits and bids
        const auctionDetails = await PostAuction.findById(params.id).populate({
          path: 'auction',
          populate: {
            path: 'bakugan',
            model: 'Bakugan'
          }
        });
        if (!auctionDetails) {
          return NextResponse.json({ error: 'Auction details not found' }, { status: 404 });
        }

        const fullPrice = auctionDetails.auction.currentPrice;
        
        // Validate auction price
        if (!fullPrice || fullPrice <= 0) {
          console.error(`Invalid auction price for post-auction ${params.id}: ${fullPrice}`);
          return NextResponse.json({ 
            error: 'Invalid auction price data. Please contact support.' 
          }, { status: 400 });
        }
        
        // Find the actual deposit amount paid by this buyer
        let depositAmount = 0;
        
        // Check if deposits array exists and find buyer's deposit
        if (auctionDetails.auction.deposits && Array.isArray(auctionDetails.auction.deposits)) {
          const buyerDeposit = auctionDetails.auction.deposits.find(
            (deposit: any) => deposit.user.toString() === userId && deposit.status === 'paid'
          );
          
          if (buyerDeposit) {
            depositAmount = buyerDeposit.amount;
          }
        }
        
        // Fallback: check in bids for depositAmount if no deposit found
        if (depositAmount === 0 && auctionDetails.auction.bids && Array.isArray(auctionDetails.auction.bids)) {
          const buyerBid = auctionDetails.auction.bids.find(
            (bid: any) => bid.user.toString() === userId && bid.depositPaid
          );
          if (buyerBid && buyerBid.depositAmount) {
            depositAmount = buyerBid.depositAmount;
          }
        }
        
        // If still no deposit found, use a default calculation (e.g., 10% of current price)
        if (depositAmount === 0) {
          depositAmount = Math.round(fullPrice * 0.1); // 10% deposit as fallback
          console.warn(`No deposit found for user ${userId} in auction ${auctionDetails.auction._id}, using 10% fallback: ${depositAmount}`);
        }

        // Calculate remaining payment amount (full price - actual deposit paid)
        const paymentAmount = fullPrice - depositAmount;

        // Check buyer's balance
        const buyer = await User.findById(postAuction.buyer);
        if (!buyer) {
          console.error(`Buyer not found: ${postAuction.buyer}`);
          return NextResponse.json({ error: 'Buyer not found' }, { status: 404 });
        }

        console.log(`Payment confirmation - Buyer: ${buyer._id}, Balance: ${buyer.balance}, Payment Amount: ${paymentAmount}, Full Price: ${fullPrice}, Deposit: ${depositAmount}`);

        if (buyer.balance < paymentAmount) {
          console.warn(`Insufficient balance - User: ${buyer._id}, Balance: ${buyer.balance}, Required: ${paymentAmount}`);
          return NextResponse.json({ 
            error: `Insufficient balance. You need ฿${paymentAmount.toLocaleString()} (Full price ฿${fullPrice.toLocaleString()} - Deposit ฿${depositAmount.toLocaleString()}). Please top up your account.` 
          }, { status: 400 });
        }

        // Deduct remaining balance from buyer
        const previousBalance = buyer.balance;
        buyer.balance -= paymentAmount;
        await buyer.save();

        console.log(`Balance updated - User: ${buyer._id}, Previous: ${previousBalance}, New: ${buyer.balance}, Deducted: ${paymentAmount}`);

        // Create transaction record
        const transaction = new Transaction({
          user: postAuction.buyer,
          type: 'payment',
          amount: -paymentAmount,
          description: `Final payment for auction: ${auctionDetails.auction.bakugan?.name || 'Bakugan'} (Full price ฿${fullPrice.toLocaleString()} - Deposit ฿${depositAmount.toLocaleString()})`,
          auction: auctionDetails.auction._id,
          relatedAuction: auctionDetails.auction._id,
          relatedPostAuction: postAuction._id,
          status: 'completed',
          metadata: {
            bidAmount: fullPrice,
            depositPercentage: Math.round((depositAmount / fullPrice) * 100),
            originalDepositAmount: depositAmount,
            paymentMethod: 'account_balance'
          },
          completedAt: new Date(),
          createdAt: new Date()
        });
        await transaction.save();

        console.log(`Transaction created - ID: ${transaction._id}, User: ${transaction.user}, Amount: ${transaction.amount}`);

        postAuction.status = 'payment_confirmed';
        postAuction.paymentConfirmedAt = new Date();
        
        // Save postAuction immediately after payment confirmation
        try {
          await postAuction.save();
          console.log(`PostAuction status updated successfully to payment_confirmed for ID: ${postAuction._id}`);
        } catch (saveError) {
          console.error('Error saving postAuction:', saveError);
          // Even if postAuction save fails, we already deducted money and created transaction
          // So we should still return success but log the error
        }

        // Re-populate the postAuction data before returning and publishing
        const updatedPostAuction = await PostAuction.findById(params.id)
          .populate({
            path: 'auction',
            populate: {
              path: 'bakugan',
              model: 'Bakugan'
            }
          })
          .populate('buyer', 'name email')
          .populate('seller', 'name email')
          .populate('messages.sender', 'name email');

        // Publish status update via Ably with populated data (don't let this fail the request)
        try {
          const channel = ablyServer.channels.get(`post-auction:${params.id}`);
          await channel.publish('status-update', {
            status: updatedPostAuction.status,
            postAuction: updatedPostAuction
          });
          console.log('Ably status update published successfully');
        } catch (ablyError) {
          console.error('Error publishing status update via Ably:', ablyError);
          // Don't fail the request if Ably fails
        }

        // Return success immediately for payment confirmation
        return NextResponse.json({ 
          message: 'Payment confirmed successfully',
          postAuction: updatedPostAuction,
          transaction: {
            id: transaction._id,
            amount: transaction.amount,
            description: transaction.description
          }
        });

      case 'ship_item':
        // Only seller can ship item
        if (postAuction.seller.toString() !== userId) {
          return NextResponse.json({ error: 'Only seller can ship item' }, { status: 403 });
        }
        if (postAuction.status !== 'payment_confirmed') {
          return NextResponse.json({ error: 'Payment must be confirmed before shipping' }, { status: 400 });
        }
        if (!trackingNumber) {
          return NextResponse.json({ error: 'Tracking number is required' }, { status: 400 });
        }
        postAuction.status = 'shipped';
        postAuction.trackingNumber = trackingNumber;
        if (packagingVideoUrl) {
          postAuction.packagingVideoUrl = packagingVideoUrl;
          postAuction.packagingVideoUploadedAt = new Date();
        }
        postAuction.shippedAt = new Date();
        break;

      case 'confirm_delivery':
        // Only buyer can confirm delivery and complete transaction
        if (postAuction.buyer.toString() !== userId) {
          return NextResponse.json({ error: 'Only buyer can confirm delivery' }, { status: 403 });
        }
        if (postAuction.status !== 'shipped') {
          return NextResponse.json({ error: 'Item must be shipped before confirming delivery' }, { status: 400 });
        }

        // Get auction details for payment calculation
        const completionAuctionDetails = await PostAuction.findById(params.id).populate({
          path: 'auction',
          populate: {
            path: 'bakugan',
            model: 'Bakugan'
          }
        });

        if (!completionAuctionDetails) {
          return NextResponse.json({ error: 'Auction details not found' }, { status: 404 });
        }

        const auctionPrice = completionAuctionDetails.auction.currentPrice;
        if (!auctionPrice || auctionPrice <= 0) {
          return NextResponse.json({ error: 'Invalid auction price' }, { status: 400 });
        }

        // Calculate platform fee (3%)
        const platformFeeRate = 0.03;
        const platformFeeAmount = Math.round(auctionPrice * platformFeeRate);
        const sellerPayoutAmount = auctionPrice - platformFeeAmount;

        // Update seller balance
        const seller = await User.findById(postAuction.seller);
        if (!seller) {
          return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
        }

        console.log(`[SELLER TRANSACTION] Starting transaction creation for seller ${postAuction.seller}`);
        console.log(`[SELLER TRANSACTION] Auction Price: ${auctionPrice}, Platform Fee: ${platformFeeAmount}, Net Amount: ${sellerPayoutAmount}`);

        // Create auction completed transaction (full sale amount received)
        const auctionCompletedTransaction = new Transaction({
          user: postAuction.seller,
          type: 'auction_completed',
          amount: auctionPrice,
          description: `Auction completed: ${completionAuctionDetails.auction.bakugan?.name || 'Bakugan'} - Sale amount received`,
          auction: completionAuctionDetails.auction._id,
          relatedAuction: completionAuctionDetails.auction._id,
          relatedPostAuction: postAuction._id,
          status: 'completed',
          metadata: {
            bidAmount: auctionPrice,
            saleAmount: auctionPrice,
            platformFeeRate: platformFeeRate,
            platformFeeAmount: platformFeeAmount
          },
          completedAt: new Date(),
          createdAt: new Date()
        });
        await auctionCompletedTransaction.save();
        console.log(`[SELLER TRANSACTION] ✅ Auction completed transaction saved - ID: ${auctionCompletedTransaction._id}, Amount: +${auctionPrice}`);

        // Create platform fee transaction record (deduction)
        const platformFeeTransaction = new Transaction({
          user: postAuction.seller,
          type: 'platform_fee',
          amount: -platformFeeAmount,
          description: `Platform fee (3%) for auction: ${completionAuctionDetails.auction.bakugan?.name || 'Bakugan'}`,
          auction: completionAuctionDetails.auction._id,
          relatedAuction: completionAuctionDetails.auction._id,
          relatedPostAuction: postAuction._id,
          relatedTransactionId: auctionCompletedTransaction._id,
          status: 'completed',
          metadata: {
            bidAmount: auctionPrice,
            platformFeeRate: platformFeeRate,
            saleAmount: auctionPrice
          },
          completedAt: new Date(),
          createdAt: new Date()
        });
        await platformFeeTransaction.save();
        console.log(`[SELLER TRANSACTION] ✅ Platform fee transaction saved - ID: ${platformFeeTransaction._id}, Amount: -${platformFeeAmount}`);

        // Update seller balance (net amount after platform fee)
        const previousSellerBalance = seller.balance;
        seller.balance += sellerPayoutAmount;
        await seller.save();
        console.log(`[SELLER TRANSACTION] ✅ Seller balance updated - Previous: ${previousSellerBalance}, New: ${seller.balance}, Added: +${sellerPayoutAmount}`);

        // Update post auction record - mark as both delivered and completed
        postAuction.status = 'completed';
        postAuction.deliveredAt = new Date();
        postAuction.completedAt = new Date();
        postAuction.platformFeeDeducted = true;
        postAuction.platformFeeAmount = platformFeeAmount;
        postAuction.sellerPayoutAmount = sellerPayoutAmount;
        postAuction.sellerPayoutAt = new Date();

        console.log(`Transaction completed - Seller: ${seller._id}, Payout: ${sellerPayoutAmount}, Platform Fee: ${platformFeeAmount}`);
        break;

      case 'create_dispute':
        // Only buyer can create dispute
        if (postAuction.buyer.toString() !== userId) {
          return NextResponse.json({ error: 'Only buyer can create dispute' }, { status: 403 });
        }
        if (!['shipped', 'delivered'].includes(postAuction.status)) {
          return NextResponse.json({ error: 'Can only dispute after item is shipped' }, { status: 400 });
        }
        if (!disputeReason) {
          return NextResponse.json({ error: 'Dispute reason is required' }, { status: 400 });
        }
        postAuction.status = 'disputed';
        postAuction.disputeReason = disputeReason;
        
        // Handle dispute evidence (existing images/documents)
        const evidence = disputeEvidence || [];
        
        // Add dispute videos as evidence if provided
        if (disputeVideos && Array.isArray(disputeVideos) && disputeVideos.length > 0) {
          disputeVideos.forEach((videoUrl: string) => {
            evidence.push({
              type: 'video',
              url: videoUrl,
              description: 'Buyer dispute video evidence',
              uploadedAt: new Date()
            });
          });
        }
        
        postAuction.disputeEvidence = evidence;
        postAuction.disputeCreatedAt = new Date();
        break;

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // For non-payment actions, save normally
    await postAuction.save();

    // Re-populate the postAuction data before returning and publishing
    const updatedPostAuctionData = await PostAuction.findById(params.id)
      .populate({
        path: 'auction',
        populate: {
          path: 'bakugan',
          model: 'Bakugan'
        }
      })
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .populate('messages.sender', 'name email');

    // Publish status update via Ably with populated data
    try {
      const channel = ablyServer.channels.get(`post-auction:${params.id}`);
      await channel.publish('status-update', {
        status: updatedPostAuctionData.status,
        postAuction: updatedPostAuctionData
      });
    } catch (error) {
      console.error('Error publishing status update via Ably:', error);
      // Don't fail the request if Ably fails
    }

    return NextResponse.json({ 
      message: 'Status updated successfully',
      postAuction: updatedPostAuctionData 
    });
  } catch (error) {
    console.error('Error updating post-auction:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.error('Error details:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : String(error),
      action: requestBody?.action || 'unknown',
      postAuctionId: params.id,
      userId: (await getServerSession(authOptions))?.user?.id
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

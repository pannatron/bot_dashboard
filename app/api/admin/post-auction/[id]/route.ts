import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan';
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

    // Check if user is admin (using same method as main API)
    const user = await User.findOne({ email: session.user.email });
    console.log('Admin Post Auction Detail API - User check:', {
      userEmail: session.user.email,
      userFound: !!user,
      isAdmin: user?.isAdmin,
      userRole: user?.role
    });
    
    if (!user || !user.isAdmin) {
      console.log('Admin Post Auction Detail API - Access denied:', {
        userExists: !!user,
        isAdmin: user?.isAdmin,
        sessionUser: session.user
      });
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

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
      .populate('disputeResolvedBy', 'name email')
      .populate('messages.sender', 'name email');

    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    return NextResponse.json({ postAuction });
  } catch (error) {
    console.error('Error fetching post-auction for admin:', error);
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
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Check if user is admin (using same method as main API)
    const user = await User.findOne({ email: session.user.email });
    console.log('Admin Post Auction PATCH API - User check:', {
      userEmail: session.user.email,
      userFound: !!user,
      isAdmin: user?.isAdmin,
      userRole: user?.role
    });
    
    if (!user || !user.isAdmin) {
      console.log('Admin Post Auction PATCH API - Access denied:', {
        userExists: !!user,
        isAdmin: user?.isAdmin,
        sessionUser: session.user
      });
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { 
      action, 
      resolution, 
      decision, 
      message, 
      disputeStatus, 
      reason, 
      partialRefundAmount,
      trackingNumber,
      videoUrl,
      videoType 
    } = await request.json();

    const postAuction = await PostAuction.findById(params.id).populate({
      path: 'auction',
      populate: {
        path: 'bakugan',
        model: 'Bakugan'
      }
    });

    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    // Allow certain actions for different statuses
    const allowedActions: Record<string, string[]> = {
      'disputed': ['resolve_dispute', 'send_message', 'set_dispute_status'],
      'awaiting_return': ['send_message', 'update_return_tracking', 'confirm_return'],
      'under_review': ['send_message', 'complete_return_process'],
      'payment_confirmed': ['send_message'],
      'shipped': ['send_message'],
      'delivered': ['send_message']
    };

    if (!allowedActions[postAuction.status]?.includes(action)) {
      return NextResponse.json({ 
        error: `Action '${action}' not allowed for status '${postAuction.status}'` 
      }, { status: 400 });
    }

    switch (action) {
      case 'send_message':
        if (!message || !message.trim()) {
          return NextResponse.json({ error: 'Message is required' }, { status: 400 });
        }

        // Add admin message to the conversation
        const adminMessage = {
          sender: session.user.id,
          message: message.trim(),
          timestamp: new Date(),
          isRead: false,
          isAdmin: true
        };

        postAuction.messages.push(adminMessage);
        await postAuction.save();

        // Publish message via Ably
        try {
          const channel = ablyServer.channels.get(`post-auction:${params.id}`);
          await channel.publish('new-message', {
            message: adminMessage,
            postAuction: postAuction
          });
        } catch (error) {
          console.error('Error publishing message via Ably:', error);
        }

        console.log(`Admin message sent by ${session.user.id} to PostAuction: ${postAuction._id}`);
        break;

      case 'set_dispute_status':
        if (!disputeStatus || !['reject', 'cancel_order', 'partial_refund'].includes(disputeStatus)) {
          return NextResponse.json({ error: 'Valid dispute status is required' }, { status: 400 });
        }

        const auctionPrice = postAuction.auction.currentPrice;
        if (!auctionPrice || auctionPrice <= 0) {
          return NextResponse.json({ error: 'Invalid auction price' }, { status: 400 });
        }

        const platformFeeRate = 0.03;
        const platformFeeAmount = Math.round(auctionPrice * platformFeeRate);
        const sellerPayoutAmount = auctionPrice - platformFeeAmount;

        if (disputeStatus === 'reject') {
          if (!reason || !reason.trim()) {
            return NextResponse.json({ error: 'Reason is required for rejecting dispute' }, { status: 400 });
          }

          // Reject dispute - release funds to seller
          const seller = await User.findById(postAuction.seller);
          if (!seller) {
            return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
          }

          seller.balance += sellerPayoutAmount;
          await seller.save();

          // Create seller payout transaction
          const sellerPayoutTransaction = new Transaction({
            user: postAuction.seller,
            type: 'seller_payout',
            amount: sellerPayoutAmount,
            description: `Seller payout for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Dispute rejected (฿${auctionPrice.toLocaleString()} - 3% platform fee)`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice,
              paymentMethod: 'dispute_rejected_payout',
              platformFeeRate: platformFeeRate,
              platformFeeAmount: platformFeeAmount,
              originalAmount: auctionPrice,
              disputeStatus: 'reject',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await sellerPayoutTransaction.save();

          // Create platform fee transaction record
          const platformFeeTransaction = new Transaction({
            user: postAuction.seller,
            type: 'platform_fee',
            amount: -platformFeeAmount,
            description: `Platform fee (3%) for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Dispute rejected`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            relatedTransactionId: sellerPayoutTransaction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice,
              platformFeeRate: platformFeeRate,
              sellerPayoutAmount: sellerPayoutAmount,
              disputeStatus: 'reject',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await platformFeeTransaction.save();

          postAuction.status = 'completed';
          postAuction.completedAt = new Date();
          postAuction.platformFeeDeducted = true;
          postAuction.platformFeeAmount = platformFeeAmount;
          postAuction.sellerPayoutAmount = sellerPayoutAmount;
          postAuction.sellerPayoutAt = new Date();
          postAuction.disputeResolvedAt = new Date();
          postAuction.disputeResolvedBy = session.user.id;
          postAuction.disputeResolution = `Dispute rejected: ${reason}`;

        } else if (disputeStatus === 'cancel_order') {
          // Cancel order - buyer must return item
          postAuction.status = 'awaiting_return';
          postAuction.returnRequiredAt = new Date();
          postAuction.disputeResolution = 'Order cancelled - buyer must return item for full refund';

        } else if (disputeStatus === 'partial_refund') {
          if (!partialRefundAmount || partialRefundAmount <= 0 || partialRefundAmount >= auctionPrice) {
            return NextResponse.json({ 
              error: 'Valid partial refund amount is required (must be between 0 and auction price)' 
            }, { status: 400 });
          }

          // Process partial refund
          const buyer = await User.findById(postAuction.buyer);
          const seller = await User.findById(postAuction.seller);
          
          if (!buyer || !seller) {
            return NextResponse.json({ error: 'Buyer or seller not found' }, { status: 404 });
          }

          // Refund partial amount to buyer
          buyer.balance += partialRefundAmount;
          await buyer.save();

          // Pay remaining amount to seller (minus platform fee)
          const remainingAmount = auctionPrice - partialRefundAmount;
          const sellerPayout = remainingAmount - Math.round(remainingAmount * platformFeeRate);
          seller.balance += sellerPayout;
          await seller.save();

          // Create buyer refund transaction
          const buyerRefundTransaction = new Transaction({
            user: postAuction.buyer,
            type: 'partial_refund',
            amount: partialRefundAmount,
            description: `Partial refund for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin decision`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice,
              refundAmount: partialRefundAmount,
              remainingAmount: remainingAmount,
              disputeStatus: 'partial_refund',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await buyerRefundTransaction.save();

          // Create seller payout transaction
          const sellerPayoutTransaction = new Transaction({
            user: postAuction.seller,
            type: 'seller_payout',
            amount: sellerPayout,
            description: `Seller payout for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Partial refund case (฿${remainingAmount.toLocaleString()} - 3% platform fee)`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice,
              refundAmount: partialRefundAmount,
              remainingAmount: remainingAmount,
              platformFeeAmount: Math.round(remainingAmount * platformFeeRate),
              disputeStatus: 'partial_refund',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await sellerPayoutTransaction.save();

          postAuction.status = 'completed';
          postAuction.completedAt = new Date();
          postAuction.platformFeeDeducted = true;
          postAuction.platformFeeAmount = Math.round(remainingAmount * platformFeeRate);
          postAuction.sellerPayoutAmount = sellerPayout;
          postAuction.sellerPayoutAt = new Date();
          postAuction.partialRefundAmount = partialRefundAmount;
          postAuction.disputeResolvedAt = new Date();
          postAuction.disputeResolvedBy = session.user.id;
          postAuction.disputeResolution = `Partial refund processed: ฿${partialRefundAmount.toLocaleString()} to buyer, ฿${sellerPayout.toLocaleString()} to seller`;
        }

        await postAuction.save();

        // Publish status update via Ably
        try {
          const channel = ablyServer.channels.get(`post-auction:${params.id}`);
          await channel.publish('status-update', {
            status: postAuction.status,
            disputeStatus: disputeStatus,
            postAuction: postAuction
          });
        } catch (error) {
          console.error('Error publishing status update via Ably:', error);
        }

        console.log(`Dispute status set to ${disputeStatus} by admin ${session.user.id} - PostAuction: ${postAuction._id}`);
        break;

      case 'update_return_tracking':
        if (!trackingNumber || !trackingNumber.trim()) {
          return NextResponse.json({ error: 'Tracking number is required' }, { status: 400 });
        }

        postAuction.returnTrackingNumber = trackingNumber.trim();
        postAuction.returnTrackingUpdatedAt = new Date();
        await postAuction.save();

        console.log(`Return tracking updated by admin ${session.user.id} - PostAuction: ${postAuction._id}`);
        break;

      case 'confirm_return':
        if (!videoUrl || !videoUrl.trim()) {
          return NextResponse.json({ error: 'Unboxing video URL is required' }, { status: 400 });
        }

        postAuction.status = 'under_review';
        postAuction.returnUnboxingVideoUrl = videoUrl.trim();
        postAuction.returnUnboxingVideoType = videoType || 'video';
        postAuction.returnConfirmedAt = new Date();
        await postAuction.save();

        console.log(`Return confirmed by admin ${session.user.id} - PostAuction: ${postAuction._id}`);
        break;

      case 'complete_return_process':
        if (!decision || !['approve_return', 'reject_return'].includes(decision)) {
          return NextResponse.json({ error: 'Valid decision is required for return process' }, { status: 400 });
        }

        const auctionPrice2 = postAuction.auction.currentPrice;
        if (!auctionPrice2 || auctionPrice2 <= 0) {
          return NextResponse.json({ error: 'Invalid auction price' }, { status: 400 });
        }

        const platformFeeRate2 = 0.03;
        const platformFeeAmount2 = Math.round(auctionPrice2 * platformFeeRate2);
        const sellerPayoutAmount2 = auctionPrice2 - platformFeeAmount2;

        if (decision === 'approve_return') {
          // Approve return - refund buyer
          const buyer = await User.findById(postAuction.buyer);
          if (!buyer) {
            return NextResponse.json({ error: 'Buyer not found' }, { status: 404 });
          }

          buyer.balance += auctionPrice2;
          await buyer.save();

          // Create refund transaction
          const refundTransaction = new Transaction({
            user: postAuction.buyer,
            type: 'return_refund',
            amount: auctionPrice2,
            description: `Return refund for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Item returned successfully`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice2,
              returnApproved: true,
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await refundTransaction.save();

          postAuction.status = 'cancelled';
          postAuction.disputeResolution = 'Return approved - full refund issued to buyer';

        } else if (decision === 'reject_return') {
          // Reject return - pay seller (fake/incorrect item returned)
          const seller = await User.findById(postAuction.seller);
          if (!seller) {
            return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
          }

          seller.balance += sellerPayoutAmount2;
          await seller.save();

          // Create seller payout transaction
          const sellerPayoutTransaction = new Transaction({
            user: postAuction.seller,
            type: 'seller_payout',
            amount: sellerPayoutAmount2,
            description: `Seller payout for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Return rejected (fake/incorrect item) (฿${auctionPrice2.toLocaleString()} - 3% platform fee)`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice2,
              paymentMethod: 'return_rejected_payout',
              platformFeeRate: platformFeeRate2,
              platformFeeAmount: platformFeeAmount2,
              originalAmount: auctionPrice2,
              returnRejected: true,
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await sellerPayoutTransaction.save();

          // Create platform fee transaction record
          const platformFeeTransaction = new Transaction({
            user: postAuction.seller,
            type: 'platform_fee',
            amount: -platformFeeAmount2,
            description: `Platform fee (3%) for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Return rejected`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            relatedTransactionId: sellerPayoutTransaction._id,
            status: 'completed',
            metadata: {
              bidAmount: auctionPrice2,
              platformFeeRate: platformFeeRate2,
              sellerPayoutAmount: sellerPayoutAmount2,
              returnRejected: true,
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await platformFeeTransaction.save();

          postAuction.status = 'completed';
          postAuction.completedAt = new Date();
          postAuction.platformFeeDeducted = true;
          postAuction.platformFeeAmount = platformFeeAmount2;
          postAuction.sellerPayoutAmount = sellerPayoutAmount2;
          postAuction.sellerPayoutAt = new Date();
          postAuction.disputeResolution = 'Return rejected - fake/incorrect item returned, funds released to seller';
        }

        postAuction.disputeResolvedAt = new Date();
        postAuction.disputeResolvedBy = session.user.id;
        postAuction.returnProcessCompletedAt = new Date();
        await postAuction.save();

        // Publish status update via Ably
        try {
          const channel = ablyServer.channels.get(`post-auction:${params.id}`);
          await channel.publish('status-update', {
            status: postAuction.status,
            returnDecision: decision,
            postAuction: postAuction
          });
        } catch (error) {
          console.error('Error publishing status update via Ably:', error);
        }

        console.log(`Return process completed with decision ${decision} by admin ${session.user.id} - PostAuction: ${postAuction._id}`);
        break;
      case 'resolve_dispute':
        if (!resolution) {
          return NextResponse.json({ error: 'Resolution is required' }, { status: 400 });
        }
        if (!decision || !['approve_buyer', 'approve_seller', 'complete_transaction'].includes(decision)) {
          return NextResponse.json({ error: 'Valid decision is required' }, { status: 400 });
        }

        const resolveAuctionPrice = postAuction.auction.currentPrice;
        if (!resolveAuctionPrice || resolveAuctionPrice <= 0) {
          return NextResponse.json({ error: 'Invalid auction price' }, { status: 400 });
        }

        // Calculate platform fee (3%)
        const resolvePlatformFeeRate = 0.03;
        const resolvePlatformFeeAmount = Math.round(resolveAuctionPrice * resolvePlatformFeeRate);
        const resolveSellerPayoutAmount = resolveAuctionPrice - resolvePlatformFeeAmount;

        if (decision === 'approve_buyer') {
          // Buyer wins dispute - refund buyer, no payment to seller
          const buyer = await User.findById(postAuction.buyer);
          if (!buyer) {
            return NextResponse.json({ error: 'Buyer not found' }, { status: 404 });
          }

          // Refund full amount to buyer
          buyer.balance += resolveAuctionPrice;
          await buyer.save();

          // Create refund transaction
          const refundTransaction = new Transaction({
            user: postAuction.buyer,
            type: 'bid_refund',
            amount: resolveAuctionPrice,
            description: `Dispute refund for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin decision: Buyer approved`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: resolveAuctionPrice,
              paymentMethod: 'dispute_refund',
              adminDecision: 'approve_buyer',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await refundTransaction.save();

          postAuction.status = 'cancelled';
        } else if (decision === 'approve_seller') {
          // Seller wins dispute - pay seller, no refund to buyer
          const seller = await User.findById(postAuction.seller);
          if (!seller) {
            return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
          }

          // Pay seller with platform fee deduction
          seller.balance += resolveSellerPayoutAmount;
          await seller.save();

          // Create seller payout transaction
          const sellerPayoutTransaction = new Transaction({
            user: postAuction.seller,
            type: 'seller_payout',
            amount: resolveSellerPayoutAmount,
            description: `Dispute payout for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin decision: Seller approved (฿${resolveAuctionPrice.toLocaleString()} - 3% platform fee)`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: resolveAuctionPrice,
              paymentMethod: 'dispute_payout',
              platformFeeRate: resolvePlatformFeeRate,
              platformFeeAmount: resolvePlatformFeeAmount,
              originalAmount: resolveAuctionPrice,
              adminDecision: 'approve_seller',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await sellerPayoutTransaction.save();

          // Create platform fee transaction record
          const platformFeeTransaction = new Transaction({
            user: postAuction.seller,
            type: 'platform_fee',
            amount: -resolvePlatformFeeAmount,
            description: `Platform fee (3%) for disputed auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin decision: Seller approved`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            relatedTransactionId: sellerPayoutTransaction._id,
            status: 'completed',
            metadata: {
              bidAmount: resolveAuctionPrice,
              platformFeeRate: resolvePlatformFeeRate,
              sellerPayoutAmount: resolveSellerPayoutAmount,
              adminDecision: 'approve_seller',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await platformFeeTransaction.save();

          postAuction.status = 'completed';
          postAuction.completedAt = new Date();
          postAuction.platformFeeDeducted = true;
          postAuction.platformFeeAmount = resolvePlatformFeeAmount;
          postAuction.sellerPayoutAmount = resolveSellerPayoutAmount;
          postAuction.sellerPayoutAt = new Date();
        } else if (decision === 'complete_transaction') {
          // Complete transaction normally - pay seller with platform fee
          const seller = await User.findById(postAuction.seller);
          if (!seller) {
            return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
          }

          seller.balance += resolveSellerPayoutAmount;
          await seller.save();

          // Create seller payout transaction
          const sellerPayoutTransaction = new Transaction({
            user: postAuction.seller,
            type: 'seller_payout',
            amount: resolveSellerPayoutAmount,
            description: `Seller payout for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin resolved dispute (฿${resolveAuctionPrice.toLocaleString()} - 3% platform fee)`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            status: 'completed',
            metadata: {
              bidAmount: resolveAuctionPrice,
              paymentMethod: 'admin_resolved_payout',
              platformFeeRate: resolvePlatformFeeRate,
              platformFeeAmount: resolvePlatformFeeAmount,
              originalAmount: resolveAuctionPrice,
              adminDecision: 'complete_transaction',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await sellerPayoutTransaction.save();

          // Create platform fee transaction record
          const platformFeeTransaction = new Transaction({
            user: postAuction.seller,
            type: 'platform_fee',
            amount: -resolvePlatformFeeAmount,
            description: `Platform fee (3%) for auction: ${postAuction.auction.bakugan?.name || 'Bakugan'} - Admin resolved dispute`,
            auction: postAuction.auction._id,
            relatedAuction: postAuction.auction._id,
            relatedPostAuction: postAuction._id,
            relatedTransactionId: sellerPayoutTransaction._id,
            status: 'completed',
            metadata: {
              bidAmount: resolveAuctionPrice,
              platformFeeRate: resolvePlatformFeeRate,
              sellerPayoutAmount: resolveSellerPayoutAmount,
              adminDecision: 'complete_transaction',
              processedBy: session.user.id
            },
            completedAt: new Date(),
            createdAt: new Date()
          });
          await platformFeeTransaction.save();

          postAuction.status = 'completed';
          postAuction.completedAt = new Date();
          postAuction.platformFeeDeducted = true;
          postAuction.platformFeeAmount = resolvePlatformFeeAmount;
          postAuction.sellerPayoutAmount = resolveSellerPayoutAmount;
          postAuction.sellerPayoutAt = new Date();
        }

        // Update dispute resolution fields
        postAuction.disputeResolvedAt = new Date();
        postAuction.disputeResolvedBy = session.user.id;
        postAuction.disputeResolution = resolution;

        await postAuction.save();

        // Publish status update via Ably
        try {
          const channel = ablyServer.channels.get(`post-auction:${params.id}`);
          await channel.publish('status-update', {
            status: postAuction.status,
            postAuction: postAuction
          });
        } catch (error) {
          console.error('Error publishing status update via Ably:', error);
        }

        console.log(`Dispute resolved by admin ${session.user.id} - Decision: ${decision}, PostAuction: ${postAuction._id}`);
        break;

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    // Re-populate the postAuction data before returning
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
      .populate('disputeResolvedBy', 'name email')
      .populate('messages.sender', 'name email');

    return NextResponse.json({ 
      message: 'Dispute resolved successfully',
      postAuction: updatedPostAuction 
    });
  } catch (error) {
    console.error('Error resolving dispute:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../auth/[...nextauth]/route';
import connectDB from '../../../../lib/mongodb';
import TopupRequest from '../../../../lib/models/TopupRequest';
import User from '../../../../lib/models/User';
import Transaction from '../../../../lib/models/Transaction';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    if (!session.user?.isAdmin) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    await connectDB();

    const { requestId, action, adminNotes } = await request.json();

    // Validate input
    if (!requestId || !action || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ 
        error: 'Invalid request data' 
      }, { status: 400 });
    }

    // Find the topup request
    const topupRequest = await TopupRequest.findById(requestId);
    
    if (!topupRequest) {
      return NextResponse.json({ 
        error: 'Topup request not found' 
      }, { status: 404 });
    }

    if (topupRequest.status !== 'pending') {
      return NextResponse.json({ 
        error: 'Request has already been processed' 
      }, { status: 400 });
    }

    // Update the topup request
    topupRequest.status = action === 'approve' ? 'approved' : 'rejected';
    topupRequest.adminNotes = adminNotes || null;
    topupRequest.processedBy = session.user.email; // Store email as string for now
    topupRequest.processedAt = new Date();
    topupRequest.updatedAt = new Date();

    await topupRequest.save();

    // If approved, add money to user's balance
    if (action === 'approve') {
      const user = await User.findById(topupRequest.userId);
      
      if (!user) {
        return NextResponse.json({ 
          error: 'User not found' 
        }, { status: 404 });
      }

      // Add amount to user balance
      const currentBalance = user.balance || 0;
      user.balance = currentBalance + topupRequest.amount;
      user.updatedAt = new Date();
      
      await user.save();

      // Update the related transaction
      await Transaction.findOneAndUpdate(
        { 
          'metadata.topupRequestId': topupRequest._id,
          type: 'topup_request'
        },
        {
          status: 'completed',
          updatedAt: new Date()
        }
      );

      // Create a new transaction for the balance addition
      const balanceTransaction = new Transaction({
        user: user._id,
        type: 'topup',
        amount: topupRequest.amount,
        status: 'completed',
        description: `Balance top-up approved - ${topupRequest.amount} THB`,
        metadata: {
          topupRequestId: topupRequest._id,
          processedBy: session.user.email,
          adminNotes: adminNotes
        }
      });

      await balanceTransaction.save();

    } else {
      // If rejected, update the related transaction
      await Transaction.findOneAndUpdate(
        { 
          'metadata.topupRequestId': topupRequest._id,
          type: 'topup_request'
        },
        {
          status: 'failed',
          updatedAt: new Date()
        }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Topup request ${action}d successfully`,
      request: topupRequest
    });

  } catch (error) {
    console.error('Process topup request error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

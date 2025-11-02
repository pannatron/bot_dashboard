import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../auth/[...nextauth]/route';
import connectDB from '../../../../lib/mongodb';
import User from '../../../../lib/models/User';

// PUT - Approve or reject KYC
export async function PUT(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const adminUser = await User.findOne({ email: session.user.email });
    if (!adminUser || !adminUser.isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { action, rejectionReason } = await request.json();
    
    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    if (action === 'reject' && !rejectionReason) {
      return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
    }

    const user = await User.findById(params.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.kycStatus !== 'submitted') {
      return NextResponse.json({ 
        error: 'KYC must be in submitted status to review' 
      }, { status: 400 });
    }

    // Update KYC status
    user.kycStatus = action === 'approve' ? 'approved' : 'rejected';
    user.kycReviewedAt = new Date();
    user.kycReviewedBy = adminUser.username;
    
    if (action === 'reject') {
      user.kycRejectionReason = rejectionReason;
    } else {
      user.kycRejectionReason = undefined;
    }

    await user.save();

    return NextResponse.json({
      message: `KYC ${action}d successfully`,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        kycStatus: user.kycStatus,
        kycReviewedAt: user.kycReviewedAt,
        kycReviewedBy: user.kycReviewedBy,
        kycRejectionReason: user.kycRejectionReason,
      },
    });
  } catch (error) {
    console.error('Error reviewing KYC:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

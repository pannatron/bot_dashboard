import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';

export const dynamic = 'force-dynamic';

// GET - Get all KYC submissions for admin review
export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;

    // Build query
    const query: any = {};
    if (status && status !== 'all') {
      query.kycStatus = status;
    } else {
      // Show all except pending (users who haven't submitted anything)
      query.kycStatus = { $in: ['submitted', 'approved', 'rejected'] };
    }

    const users = await User.find(query)
      .select('username email kycStatus kycDocumentUrl kycBankDocumentUrl kycSubmittedAt kycReviewedAt kycReviewedBy kycRejectionReason bankName branchName accountName accountNumber kycStep')
      .sort({ kycSubmittedAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(query);

    return NextResponse.json({
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching KYC submissions:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

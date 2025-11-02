import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Check if user is admin (using same method as KYC API)
    const user = await User.findOne({ email: session.user.email });
    console.log('Admin Post Auction API - User check:', {
      userEmail: session.user.email,
      userFound: !!user,
      isAdmin: user?.isAdmin,
      userRole: user?.role
    });
    
    if (!user || !user.isAdmin) {
      console.log('Admin Post Auction API - Access denied:', {
        userExists: !!user,
        isAdmin: user?.isAdmin,
        sessionUser: session.user
      });
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;

    // Build query
    const query: any = {};
    if (status) {
      query.status = status;
    }

    console.log('Admin Post Auction API - Query:', query);
    console.log('Admin Post Auction API - Skip:', skip, 'Limit:', limit);

    // Get disputed post auctions for admin review
    const postAuctions = await PostAuction.find(query)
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
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await PostAuction.countDocuments(query);

    console.log('Admin Post Auction API - Found:', postAuctions.length, 'Total:', total);
    console.log('Admin Post Auction API - Post Auctions:', postAuctions.map(pa => ({
      id: pa._id,
      status: pa.status,
      disputeReason: pa.disputeReason,
      disputeCreatedAt: pa.disputeCreatedAt
    })));

    return NextResponse.json({
      postAuctions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching post auctions for admin:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

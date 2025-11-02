import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import Auction from '@/app/lib/models/Auction';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role'); // 'buyer' or 'seller'
    const status = searchParams.get('status');

    let query: any = {};
    
    if (role === 'buyer') {
      query.buyer = session.user.id;
    } else if (role === 'seller') {
      query.seller = session.user.id;
    } else {
      // Get both buyer and seller transactions
      query.$or = [
        { buyer: session.user.id },
        { seller: session.user.id }
      ];
    }

    if (status) {
      query.status = status;
    }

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
      .sort({ createdAt: -1 });

    return NextResponse.json({ postAuctions });
  } catch (error) {
    console.error('Error fetching post-auction data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { auctionId } = await request.json();

    await connectDB();

    // Check if auction exists and is completed
    const auction = await Auction.findById(auctionId);
    if (!auction || auction.status !== 'completed' || !auction.winner) {
      return NextResponse.json(
        { error: 'Invalid auction or auction not completed' },
        { status: 400 }
      );
    }

    // Check if post-auction already exists
    const existingPostAuction = await PostAuction.findOne({ auction: auctionId });
    if (existingPostAuction) {
      return NextResponse.json(
        { error: 'Post-auction process already exists' },
        { status: 400 }
      );
    }

    // Create payment deadline (24 hours from now)
    const paymentDeadline = new Date();
    paymentDeadline.setHours(paymentDeadline.getHours() + 24);

    const postAuction = new PostAuction({
      auction: auctionId,
      buyer: auction.winner,
      seller: auction.seller,
      paymentDeadline,
      status: 'payment_pending',
      messages: []
    });

    await postAuction.save();

    return NextResponse.json({ 
      message: 'Post-auction process created successfully',
      postAuction 
    });
  } catch (error) {
    console.error('Error creating post-auction:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

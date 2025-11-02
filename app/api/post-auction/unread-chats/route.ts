import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import User from '@/app/lib/models/User';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const userId = session.user.id;
    const user = await User.findById(userId);
    const isAdmin = user?.isAdmin || false;

    // Build query based on user role
    let query: any = {};
    if (isAdmin) {
      // Admin can see all chats
      query = {};
    } else {
      // Regular users can only see their own chats
      query = {
        $or: [
          { buyer: userId },
          { seller: userId }
        ]
      };
    }

    // Get all post-auctions for the user
    const postAuctions = await PostAuction.find(query)
      .populate({
        path: 'auction',
        select: 'bakugan currentPrice',
        model: 'Auction',
        populate: {
          path: 'bakugan',
          select: 'names size element',
          model: 'Bakugan'
        }
      })
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .populate('messages.sender', 'name email isAdmin')
      .sort({ 'messages.timestamp': -1 })
      .lean();

    // Filter and format chats with unread messages or recent activity
    const chats = postAuctions
      .map((pa: any) => {
        const messages = pa.messages || [];
        const unreadCount = messages.filter(
          (m: any) => m.sender._id.toString() !== userId && !m.isRead
        ).length;

        const lastMessage = messages[messages.length - 1];

        return {
          postAuctionId: pa._id,
          auctionId: pa.auction?._id,
          bakuganName: pa.auction?.bakugan?.names?.[0] || 'ไม่ระบุชื่อ',
          bakuganTag: pa.auction?.bakugan?.size || '',
          currentPrice: pa.auction?.currentPrice,
          buyer: pa.buyer,
          seller: pa.seller,
          orderType: 'auction', // Currently only supporting auctions, can be extended to 'blind_box'
          status: pa.status,
          unreadCount,
          lastMessage: lastMessage ? {
            sender: lastMessage.sender,
            message: lastMessage.message,
            timestamp: lastMessage.timestamp,
            isRead: lastMessage.isRead
          } : null,
          totalMessages: messages.length
        };
      })
      .filter((chat: any) => chat.totalMessages > 0) // Only show chats with messages
      .sort((a: any, b: any) => {
        // Sort by unread first, then by last message time
        if (a.unreadCount !== b.unreadCount) {
          return b.unreadCount - a.unreadCount;
        }
        if (a.lastMessage && b.lastMessage) {
          return new Date(b.lastMessage.timestamp).getTime() - new Date(a.lastMessage.timestamp).getTime();
        }
        return 0;
      });

    return NextResponse.json({ chats });
  } catch (error) {
    console.error('Error fetching unread chats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

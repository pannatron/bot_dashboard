import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import User from '@/app/lib/models/User';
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
      .populate('messages.sender', 'name email isAdmin')
      .select('messages buyer seller');

    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    // Check if user is buyer, seller, or admin
    const userId = session.user.id;
    const user = await User.findById(userId);
    const isAdmin = user?.isAdmin || false;
    
    if (!isAdmin && postAuction.buyer.toString() !== userId && postAuction.seller.toString() !== userId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Mark messages as read for current user
    const updatedMessages = postAuction.messages.map((message: any) => {
      if (message.sender._id.toString() !== userId && !message.isRead) {
        message.isRead = true;
      }
      return message;
    });

    if (updatedMessages.length > 0) {
      postAuction.messages = updatedMessages;
      await postAuction.save();
    }

    return NextResponse.json({ messages: postAuction.messages });
  } catch (error) {
    console.error('Error fetching messages:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { message } = await request.json();

    if (!message || message.trim().length === 0) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    if (message.length > 1000) {
      return NextResponse.json({ error: 'Message too long' }, { status: 400 });
    }

    await connectDB();

    const postAuction = await PostAuction.findById(params.id);
    if (!postAuction) {
      return NextResponse.json({ error: 'Post-auction not found' }, { status: 404 });
    }

    // Check if user is buyer, seller, or admin
    const userId = session.user.id;
    const user = await User.findById(userId);
    const isAdmin = user?.isAdmin || false;
    
    if (!isAdmin && postAuction.buyer.toString() !== userId && postAuction.seller.toString() !== userId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Add new message
    const newMessage = {
      sender: userId,
      message: message.trim(),
      timestamp: new Date(),
      isRead: false
    };

    postAuction.messages.push(newMessage);
    await postAuction.save();

    // Populate sender info for response
    await postAuction.populate('messages.sender', 'name email isAdmin');

    const addedMessage = postAuction.messages[postAuction.messages.length - 1];

    // Publish message via Ably to post-auction channel
    try {
      const channel = ablyServer.channels.get(`post-auction:${params.id}`);
      await channel.publish('new-message', addedMessage);
    } catch (error) {
      console.error('Error publishing message via Ably:', error);
      // Don't fail the request if Ably fails
    }

    // Publish notification to recipient's user channel
    try {
      const recipientId = userId === postAuction.buyer.toString() 
        ? postAuction.seller.toString() 
        : postAuction.buyer.toString();
      
      const userChannel = ablyServer.channels.get(`user:${recipientId}:chat`);
      await userChannel.publish('new-message', {
        postAuctionId: params.id,
        sender: {
          _id: addedMessage.sender._id,
          name: addedMessage.sender.name,
          email: addedMessage.sender.email,
          isAdmin: addedMessage.sender.isAdmin
        },
        message: addedMessage.message,
        timestamp: addedMessage.timestamp
      });
    } catch (error) {
      console.error('Error publishing user notification via Ably:', error);
      // Don't fail the request if Ably fails
    }

    return NextResponse.json({ 
      message: 'Message sent successfully',
      newMessage: addedMessage 
    });
  } catch (error) {
    console.error('Error sending message:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

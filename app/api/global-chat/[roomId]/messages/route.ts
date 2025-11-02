import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import dbConnect from '@/app/lib/mongodb';
import GlobalChatMessage from '@/app/lib/models/GlobalChatMessage';
import GlobalChatRoom from '@/app/lib/models/GlobalChatRoom';
import { ablyServer } from '@/app/lib/ably-server';
import mongoose from 'mongoose';

// GET - Get messages for a global chat room
export async function GET(
  req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { roomId } = params;
    
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return NextResponse.json(
        { error: 'Invalid room ID' },
        { status: 400 }
      );
    }

    await dbConnect();

    // Verify room exists and is active
    const room = await GlobalChatRoom.findOne({ 
      _id: roomId, 
      isActive: true 
    });

    if (!room) {
      return NextResponse.json(
        { error: 'Chat room not found' },
        { status: 404 }
      );
    }

    // Get last 100 messages
    const messages = await GlobalChatMessage.find({
      roomId,
      isDeleted: false
    })
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();

    // Reverse to get chronological order
    messages.reverse();

    return NextResponse.json({
      success: true,
      messages,
      room: {
        _id: room._id,
        name: room.name,
        nameEn: room.nameEn,
        nameTh: room.nameTh,
        icon: room.icon,
        color: room.color
      }
    });
  } catch (error: any) {
    console.error('Error fetching global chat messages:', error);
    return NextResponse.json(
      { error: 'Failed to fetch messages', details: error.message },
      { status: 500 }
    );
  }
}

// POST - Send a message to a global chat room
export async function POST(
  req: NextRequest,
  { params }: { params: { roomId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { roomId } = params;
    const { message } = await req.json();

    if (!message || !message.trim()) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return NextResponse.json(
        { error: 'Invalid room ID' },
        { status: 400 }
      );
    }

    await dbConnect();

    // Verify room exists and is active
    const room = await GlobalChatRoom.findOne({ 
      _id: roomId, 
      isActive: true 
    });

    if (!room) {
      return NextResponse.json(
        { error: 'Chat room not found' },
        { status: 404 }
      );
    }

    // Create new message
    const newMessage = await GlobalChatMessage.create({
      roomId,
      sender: {
        _id: session.user.id,
        name: session.user.name || 'User',
        email: session.user.email || '',
        isAdmin: session.user.isAdmin || false
      },
      message: message.trim(),
      timestamp: new Date()
    });

    // Publish to Ably for real-time updates
    try {
      const channel = ablyServer.channels.get(`global-chat:${roomId}`);
      
      await channel.publish('new-message', {
        _id: newMessage._id.toString(),
        roomId: newMessage.roomId.toString(),
        sender: newMessage.sender,
        message: newMessage.message,
        timestamp: newMessage.timestamp,
        isDeleted: false
      });
    } catch (ablyError) {
      console.error('Error publishing to Ably:', ablyError);
      // Don't fail the request if Ably fails
    }

    return NextResponse.json({
      success: true,
      message: newMessage
    });
  } catch (error: any) {
    console.error('Error sending global chat message:', error);
    return NextResponse.json(
      { error: 'Failed to send message', details: error.message },
      { status: 500 }
    );
  }
}

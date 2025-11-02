import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import dbConnect from '@/app/lib/mongodb';
import GlobalChatRoom from '@/app/lib/models/GlobalChatRoom';

// GET - Get all active global chat rooms
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();

    const rooms = await GlobalChatRoom.find({ isActive: true })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      rooms
    });
  } catch (error: any) {
    console.error('Error fetching global chat rooms:', error);
    return NextResponse.json(
      { error: 'Failed to fetch chat rooms', details: error.message },
      { status: 500 }
    );
  }
}

// POST - Create a new global chat room (admin only)
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Check if user is admin
    if (!session.user.isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, nameEn, nameTh, description, language, icon, color } = body;

    if (!name || !nameEn || !nameTh) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    await dbConnect();

    const newRoom = await GlobalChatRoom.create({
      name,
      nameEn,
      nameTh,
      description: description || '',
      language: language || 'global',
      icon: icon || '🌐',
      color: color || '#3B82F6',
      isActive: true
    });

    return NextResponse.json({
      success: true,
      room: newRoom
    });
  } catch (error: any) {
    console.error('Error creating global chat room:', error);
    return NextResponse.json(
      { error: 'Failed to create chat room', details: error.message },
      { status: 500 }
    );
  }
}

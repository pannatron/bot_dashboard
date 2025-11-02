import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import User from '@/app/lib/models/User';

export const dynamic = 'force-dynamic';

// GET /api/user/subscription - Get user subscription information
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    await connectDB();
    
    // Find user by email
    let user;
    
    if (session.user.email) {
      user = await User.findOne({ email: session.user.email });
    }
    
    // If not found by email, try to find by username
    if (!user && session.user.name) {
      user = await User.findOne({ username: session.user.name });
    }
    
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Return subscription information
    return NextResponse.json({
      subscriptionPlan: user.subscriptionPlan || 'free',
      subscriptionExpiry: user.subscriptionExpiry || null,
    });
  } catch (error: any) {
    console.error('Error getting subscription information:', error);
    return NextResponse.json(
      { error: 'Failed to get subscription information', details: error.message },
      { status: 500 }
    );
  }
}

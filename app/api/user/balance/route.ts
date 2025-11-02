import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';

export const dynamic = 'force-dynamic';

// GET - ดูยอดเงินของ user ปัจจุบัน
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    // หา user ปัจจุบัน
    const user = await User.findOne({ email: session.user.email }, {
      _id: 1,
      username: 1,
      email: 1,
      name: 1,
      balance: 1
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        name: user.name,
        balance: user.balance || 0
      }
    });
  } catch (error) {
    console.error('Error fetching user balance:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

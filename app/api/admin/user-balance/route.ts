import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';

// GET - ดูยอดเงินของ user ทั้งหมด (สำหรับ admin)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    // ตรวจสอบว่าเป็น admin หรือไม่
    const adminUser = await User.findOne({ email: session.user.email });
    if (!adminUser?.isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    // ดึงข้อมูล user ทั้งหมดพร้อมยอดเงิน
    const users = await User.find({}, {
      _id: 1,
      username: 1,
      email: 1,
      name: 1,
      balance: 1,
      isAdmin: 1,
      createdAt: 1
    }).sort({ createdAt: -1 });

    return NextResponse.json({ users });
  } catch (error) {
    console.error('Error fetching user balances:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - เพิ่มเงินให้ user (สำหรับ admin)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    // ตรวจสอบว่าเป็น admin หรือไม่
    const adminUser = await User.findOne({ email: session.user.email });
    if (!adminUser?.isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { userId, amount, action } = await request.json();

    if (!userId || !amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid user ID or amount' }, { status: 400 });
    }

    if (!['add', 'deduct'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action. Use "add" or "deduct"' }, { status: 400 });
    }

    // หา user ที่ต้องการแก้ไขยอดเงิน
    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    let success = false;
    let newBalance = targetUser.balance || 0;

    if (action === 'add') {
      targetUser.addBalance(amount);
      newBalance = targetUser.balance;
      success = true;
    } else if (action === 'deduct') {
      success = targetUser.deductBalance(amount);
      newBalance = targetUser.balance;
    }

    if (!success && action === 'deduct') {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    await targetUser.save();

    return NextResponse.json({ 
      message: `Successfully ${action === 'add' ? 'added' : 'deducted'} ${amount} to/from user balance`,
      user: {
        id: targetUser._id,
        username: targetUser.username,
        email: targetUser.email,
        balance: newBalance
      }
    });
  } catch (error) {
    console.error('Error updating user balance:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

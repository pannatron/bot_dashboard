import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import Transaction from '@/app/lib/models/Transaction';

// GET - ดึงสถิติค่าธรรมเนียมแพลตฟอร์ม
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // คำนวณค่าธรรมเนียมรวมทั้งหมด
    const platformFeeTransactions = await Transaction.find({
      type: 'platform_fee',
      status: 'completed'
    });

    const totalPlatformFees = platformFeeTransactions.reduce(
      (sum, transaction) => sum + Math.abs(transaction.amount),
      0
    );

    // จำนวน transaction
    const totalFeeTransactions = platformFeeTransactions.length;

    // คำนวณค่าธรรมเนียมของเดือนนี้
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const thisMonthFees = await Transaction.find({
      type: 'platform_fee',
      status: 'completed',
      createdAt: { $gte: startOfMonth }
    });

    const monthlyPlatformFees = thisMonthFees.reduce(
      (sum, transaction) => sum + Math.abs(transaction.amount),
      0
    );

    // คำนวณค่าธรรมเนียมของวันนี้
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todayFees = await Transaction.find({
      type: 'platform_fee',
      status: 'completed',
      createdAt: { $gte: startOfDay }
    });

    const dailyPlatformFees = todayFees.reduce(
      (sum, transaction) => sum + Math.abs(transaction.amount),
      0
    );

    // คำนวณยอดขายรวมทั้งหมด
    const saleTransactions = await Transaction.find({
      type: 'sale',
      status: 'completed'
    });

    const totalSales = saleTransactions.reduce(
      (sum, transaction) => sum + transaction.amount,
      0
    );

    // ดึง transaction ล่าสุด 10 รายการ
    const recentFeeTransactions = await Transaction.find({
      type: 'platform_fee',
      status: 'completed'
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('user', 'name email')
      .populate({
        path: 'auction',
        populate: {
          path: 'bakugan',
          model: 'Bakugan',
          select: 'name'
        }
      });

    return NextResponse.json({
      totalPlatformFees,
      totalFeeTransactions,
      thisMonthFees: monthlyPlatformFees,
      todayFees: dailyPlatformFees,
      recentFeeTransactions
    });
  } catch (error) {
    console.error('Error fetching platform stats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

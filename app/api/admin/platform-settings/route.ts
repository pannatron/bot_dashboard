import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import PlatformSettings from '@/app/lib/models/PlatformSettings';

// GET - ดึงการตั้งค่าทั้งหมด
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const settings = await PlatformSettings.find().sort({ createdAt: -1 });

    // ถ้ายังไม่มีการตั้งค่าค่าธรรมเนียม ให้สร้างค่า default
    let platformFeeRate = settings.find(s => s.key === 'platform_fee_rate');
    if (!platformFeeRate) {
      platformFeeRate = await PlatformSettings.create({
        key: 'platform_fee_rate',
        value: 0.03,
        description: 'Platform fee rate (default 3%)',
        updatedBy: session.user.id,
      });
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Error fetching platform settings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - อัพเดทการตั้งค่า
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { key, value } = await request.json();

    if (!key || value === undefined) {
      return NextResponse.json(
        { error: 'Key and value are required' },
        { status: 400 }
      );
    }

    // Validate platform_fee_rate
    if (key === 'platform_fee_rate') {
      const numValue = parseFloat(value);
      if (isNaN(numValue) || numValue < 0 || numValue > 1) {
        return NextResponse.json(
          { error: 'Platform fee rate must be between 0 and 1 (0% to 100%)' },
          { status: 400 }
        );
      }
    }

    await connectDB();

    const setting = await PlatformSettings.findOneAndUpdate(
      { key },
      {
        value,
        updatedBy: session.user.id,
        updatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      message: 'Setting updated successfully',
      setting,
    });
  } catch (error) {
    console.error('Error updating platform setting:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

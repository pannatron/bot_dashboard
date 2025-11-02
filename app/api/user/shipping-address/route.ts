import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';

export const dynamic = 'force-dynamic';

// GET - ดึงข้อมูลที่อยู่จัดส่ง
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // ⭐ เพิ่ม log
    // // console.log('GET shipping address for user:', user.email);
    // // console.log('Shipping address data:', user.shippingAddress);

    return NextResponse.json({
      shippingAddress: user.shippingAddress || null
    });
  } catch (error) {
    console.error('Error fetching shipping address:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - บันทึก/อัพเดทที่อยู่จัดส่ง
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      recipientName,
      phone,
      addressLine1,
      addressLine2,
      province,
      district,
      subDistrict,
      postalCode,
      notes
    } = body;

    // Validate required fields
    if (!recipientName || !phone || !addressLine1 || !province || !district || !subDistrict || !postalCode) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    await connectDB();
    
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // ⭐ เพิ่ม log ก่อน save
    // // console.log('Before save - user email:', user.email);
    // // console.log('Before save - existing shippingAddress:', user.shippingAddress);

    // Update shipping address
    user.shippingAddress = {
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2?.trim() || '',
      province: province.trim(),
      district: district.trim(),
      subDistrict: subDistrict.trim(),
      postalCode: postalCode.trim(),
      notes: notes?.trim() || '',
      updatedAt: new Date()
    };

    // ⭐ เพิ่ม log หลัง set ค่า
    // console.log('After set - new shippingAddress:', user.shippingAddress);

    // Save user
    const savedUser = await user.save();
    
    // ⭐ เพิ่ม log หลัง save
    // console.log('After save - saved shippingAddress:', savedUser.shippingAddress);
    // console.log('Save result - user ID:', savedUser._id);

    return NextResponse.json({
      message: 'Shipping address saved successfully',
      shippingAddress: savedUser.shippingAddress
    });
  } catch (error) {
    console.error('Error saving shipping address:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - ลบที่อยู่จัดส่ง
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Remove shipping address
    user.shippingAddress = undefined;
    await user.save();

    return NextResponse.json({
      message: 'Shipping address deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting shipping address:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
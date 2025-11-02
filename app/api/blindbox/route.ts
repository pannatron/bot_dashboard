import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import BlindBox from '@/app/lib/models/BlindBox';
import Bakugan from '@/app/lib/models/Bakugan';
import User from '@/app/lib/models/User';

// GET - List all blindboxes
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'active';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12');

    const query: any = {};
    if (status && status !== 'all') {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [blindBoxes, total] = await Promise.all([
      BlindBox.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BlindBox.countDocuments(query)
    ]);

    return NextResponse.json({
      success: true,
      blindBoxes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    });
  } catch (error: any) {
    console.error('Error fetching blindboxes:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// POST - Create a new blindbox
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { title, description, bakuganIds, bakuganExtras, customPricePerSlot } = body;

    // Debug: Log bakuganExtras to check if imageUrls are being sent
    console.log('=== CREATE BLIND BOX DEBUG ===');
    console.log('bakuganExtras:', JSON.stringify(bakuganExtras, null, 2));

    // Validate input
    if (!title || !bakuganIds || bakuganIds.length !== 10) {
      return NextResponse.json(
        { success: false, error: 'Title and exactly 10 Bakugan are required' },
        { status: 400 }
      );
    }

    // Fetch bakugan details
    const bakugans = await Bakugan.find({
      _id: { $in: bakuganIds }
    }).lean();

    if (bakugans.length !== 10) {
      return NextResponse.json(
        { success: false, error: 'Could not find all selected Bakugan' },
        { status: 400 }
      );
    }

    // Calculate values
    const totalValue = bakugans.reduce((sum, b) => sum + b.currentPrice, 0);
    const averageValue = totalValue / 10;
    const profitMargin = totalValue * 0.2; // 20% profit
    const recommendedPricePerSlot = Math.ceil((totalValue + profitMargin) / 10);
    const pricePerSlot = customPricePerSlot || recommendedPricePerSlot;

    // Check for at least one rare item (1.5x above average)
    const hasRareItem = bakugans.some(b => b.currentPrice >= averageValue * 1.5);
    
    if (!hasRareItem) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Must have at least one Bakugan with value 1.5x above average',
          averageValue: Math.round(averageValue),
          requiredRareValue: Math.round(averageValue * 1.5)
        },
        { status: 400 }
      );
    }

    // Get user info
    const user = await User.findById(session.user.id).lean();
    const userName = (user as any)?.name || session.user.name || 'Unknown User';

    // Prepare bakugan items with rare status, videoUrl, and description
    const bakuganItems = bakugans.map((b: any) => {
      const bakuganId = b._id.toString();
      const extras = bakuganExtras?.[bakuganId] || {};
      
      // Combine descriptionItems and customDescriptions into a single formatted string
      let formattedDescription = '';
      const descItems = extras.descriptionItems || [];
      const customDescs = extras.customDescriptions || [];
      
      if (descItems.length > 0 || customDescs.length > 0) {
        const allDescriptions = [...descItems, ...customDescs];
        formattedDescription = allDescriptions.join(' • ');
      }
      
      return {
        bakuganId: b._id,
        name: b.names[0],
        imageUrl: b.imageUrl,
        imageUrls: extras.imageUrls || [],
        price: b.currentPrice,
        isRare: b.currentPrice >= averageValue * 1.5,
        videoUrl: extras.videoUrl || undefined,
        description: formattedDescription || undefined,
      };
    });

    // Initialize 10 empty slots
    const slots = Array.from({ length: 10 }, (_, i) => ({
      slotNumber: i + 1,
      isPaid: false,
    }));

    // Create blindbox
    const blindBox = await BlindBox.create({
      title,
      description,
      creatorId: session.user.id,
      creatorName: userName,
      bakuganItems,
      totalValue,
      averageValue,
      pricePerSlot,
      profitMargin,
      slots,
      status: 'active',
    });

    return NextResponse.json({
      success: true,
      blindBox,
      message: 'BlindBox created successfully'
    });
  } catch (error: any) {
    console.error('Error creating blindbox:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

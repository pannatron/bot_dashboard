import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import BlindBox from '@/app/lib/models/BlindBox';
import User from '@/app/lib/models/User';
import Transaction from '@/app/lib/models/Transaction';
import { ablyServer } from '@/app/lib/ably-server';

// GET - Get blindbox details
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();

    const blindBox = await BlindBox.findById(params.id).lean();

    if (!blindBox) {
      return NextResponse.json(
        { success: false, error: 'BlindBox not found' },
        { status: 404 }
      );
    }

    // Debug: Log bakuganItems to check if description and videoUrl are present
    console.log('BlindBox bakuganItems:', JSON.stringify((blindBox as any).bakuganItems, null, 2));

    return NextResponse.json({
      success: true,
      blindBox
    });
  } catch (error: any) {
    console.error('Error fetching blindbox:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// PATCH - Reserve a slot (pay for a slot)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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
    const { slotNumber } = body;

    if (!slotNumber || slotNumber < 1 || slotNumber > 10) {
      return NextResponse.json(
        { success: false, error: 'Valid slot number (1-10) is required' },
        { status: 400 }
      );
    }

    // Find blindbox
    const blindBox = await BlindBox.findById(params.id);
    if (!blindBox) {
      return NextResponse.json(
        { success: false, error: 'BlindBox not found' },
        { status: 404 }
      );
    }

    if (blindBox.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'BlindBox is not active' },
        { status: 400 }
      );
    }

    // Check if slot is available
    const slot = blindBox.slots.find((s: any) => s.slotNumber === slotNumber);
    if (!slot) {
      return NextResponse.json(
        { success: false, error: 'Slot not found' },
        { status: 404 }
      );
    }

    if (slot.isPaid) {
      return NextResponse.json(
        { success: false, error: 'Slot already reserved' },
        { status: 400 }
      );
    }

    // Check user balance
    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.balance < blindBox.pricePerSlot) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Insufficient balance',
          required: blindBox.pricePerSlot,
          current: user.balance
        },
        { status: 400 }
      );
    }

    // Deduct balance
    user.balance -= blindBox.pricePerSlot;
    await user.save();

    // Update slot
    slot.userId = user._id;
    slot.username = user.name;
    slot.isPaid = true;
    slot.paidAt = new Date();

    await blindBox.save();

    // Create transaction
    await Transaction.create({
      user: user._id,
      type: 'payment',
      amount: blindBox.pricePerSlot,
      description: `Reserved slot ${slotNumber} in BlindBox: ${blindBox.title}`,
      status: 'completed',
      metadata: {
        transactionType: 'blindbox',
        blindBoxId: blindBox._id,
        slotNumber: slotNumber,
        blindBoxTitle: blindBox.title,
      },
    });

    // Broadcast slot reservation via Ably
    try {
      const channel = ablyServer.channels.get(`blindbox-${params.id}`);
      await channel.publish('slot-reserved', {
        slotNumber,
        userId: user._id.toString(),
        username: user.name,
        paidAt: slot.paidAt
      });
    } catch (ablyError) {
      console.error('Failed to broadcast slot reservation:', ablyError);
    }

    // Check if all slots are filled
    const allSlotsFilled = blindBox.slots.every((s: any) => s.isPaid);
    if (allSlotsFilled) {
      // Trigger random draw
      await performRandomDraw(blindBox, params.id);
    }

    return NextResponse.json({
      success: true,
      message: 'Slot reserved successfully',
      blindBox: await BlindBox.findById(params.id).lean(),
      allSlotsFilled
    });
  } catch (error: any) {
    console.error('Error reserving slot:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// DELETE - Cancel blindbox (creator only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    await connectDB();

    const blindBox = await BlindBox.findById(params.id);
    if (!blindBox) {
      return NextResponse.json(
        { success: false, error: 'BlindBox not found' },
        { status: 404 }
      );
    }

    // Check if user is creator
    if (blindBox.creatorId.toString() !== session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Only creator can cancel BlindBox' },
        { status: 403 }
      );
    }

    if (blindBox.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'BlindBox is not active' },
        { status: 400 }
      );
    }

    // Check if any slots are paid
    const paidSlots = blindBox.slots.filter((s: any) => s.isPaid);
    if (paidSlots.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Cannot cancel BlindBox with paid slots. Refund users first.' },
        { status: 400 }
      );
    }

    // Cancel blindbox
    blindBox.status = 'cancelled';
    await blindBox.save();

    return NextResponse.json({
      success: true,
      message: 'BlindBox cancelled successfully'
    });
  } catch (error: any) {
    console.error('Error cancelling blindbox:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// Helper function to perform random draw
async function performRandomDraw(blindBox: any, blindBoxId: string) {
  try {
    // Shuffle bakugan items
    const shuffledBakugan = [...blindBox.bakuganItems].sort(() => Math.random() - 0.5);

    // Assign each bakugan to a random slot
    const availableSlots = [...blindBox.slots];
    
    for (let i = 0; i < shuffledBakugan.length; i++) {
      // Pick a random slot from remaining slots
      const randomIndex = Math.floor(Math.random() * availableSlots.length);
      const selectedSlot = availableSlots[randomIndex];
      
      // Assign bakugan to slot
      const slotInBlindBox = blindBox.slots.find((s: any) => s.slotNumber === selectedSlot.slotNumber);
      if (slotInBlindBox) {
        slotInBlindBox.assignedBakuganId = shuffledBakugan[i].bakuganId;
        slotInBlindBox.assignedAt = new Date();
      }
      
      // Remove slot from available slots
      availableSlots.splice(randomIndex, 1);
    }

    // Update status
    blindBox.status = 'completed';
    blindBox.completedAt = new Date();

    await blindBox.save();

    // Broadcast draw completion via Ably
    try {
      const channel = ablyServer.channels.get(`blindbox-${blindBoxId}`);
      await channel.publish('draw-completed', {
        blindBoxId: blindBox._id.toString(),
        completedAt: blindBox.completedAt
      });
    } catch (ablyError) {
      console.error('Failed to broadcast draw completion:', ablyError);
    }

    console.log(`BlindBox ${blindBox._id} draw completed`);
  } catch (error) {
    console.error('Error performing random draw:', error);
    throw error;
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import User from '@/app/lib/models/User';

export const dynamic = 'force-dynamic';

// POST /api/user/subscription/upgrade - Upgrade user subscription
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const { plan, billingPeriod } = await request.json();

    // Validate input
    if (!plan || !['pro', 'elite'].includes(plan)) {
      return NextResponse.json(
        { error: 'Invalid plan' },
        { status: 400 }
      );
    }

    if (!billingPeriod || !['monthly', 'yearly'].includes(billingPeriod)) {
      return NextResponse.json(
        { error: 'Invalid billing period' },
        { status: 400 }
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

    // Calculate price based on plan and billing period
    const prices = {
      pro: {
        monthly: 69,
        yearly: 700
      },
      elite: {
        monthly: 476, // 119 * 4 = 476 THB (4x increase)
        yearly: 4800  // 1200 * 4 = 4800 THB (4x increase)
      }
    };

    const price = prices[plan as keyof typeof prices][billingPeriod as keyof typeof prices.pro];

    // Check if user has sufficient balance
    if ((user.balance || 0) < price) {
      return NextResponse.json(
        { 
          error: 'Insufficient balance',
          required: price,
          current: user.balance || 0,
          shortfall: price - (user.balance || 0)
        },
        { status: 400 }
      );
    }

    // Calculate subscription expiry
    const now = new Date();
    const expiryDate = new Date(now);
    
    if (billingPeriod === 'monthly') {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    } else {
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    }

    // Deduct balance and update subscription
    const success = user.deductBalance(price);
    
    if (!success) {
      return NextResponse.json(
        { error: 'Failed to deduct balance' },
        { status: 500 }
      );
    }

    user.subscriptionPlan = plan;
    user.subscriptionExpiry = expiryDate;
    
    await user.save();

    return NextResponse.json({
      success: true,
      message: 'Subscription upgraded successfully',
      subscription: {
        plan: user.subscriptionPlan,
        expiry: user.subscriptionExpiry,
      },
      balance: user.balance,
      amountDeducted: price
    });
  } catch (error: any) {
    console.error('Error upgrading subscription:', error);
    return NextResponse.json(
      { error: 'Failed to upgrade subscription', details: error.message },
      { status: 500 }
    );
  }
}

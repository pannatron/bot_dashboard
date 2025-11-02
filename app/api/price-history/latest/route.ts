import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import PriceHistory from '@/app/lib/models/PriceHistory';
import mongoose from 'mongoose';

// POST /api/price-history/latest - Get the latest price history for multiple bakugan IDs
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    const { bakuganIds } = await request.json();
    
    if (!bakuganIds || !Array.isArray(bakuganIds) || bakuganIds.length === 0) {
      return NextResponse.json(
        { error: 'Invalid or missing bakuganIds array' },
        { status: 400 }
      );
    }
    
    // Validate all bakugan IDs
    const validBakuganIds = bakuganIds.filter(id => 
      mongoose.Types.ObjectId.isValid(id)
    );
    
    if (validBakuganIds.length === 0) {
      return NextResponse.json(
        { error: 'No valid bakugan IDs provided' },
        { status: 400 }
      );
    }
    
    // Use aggregation to get the latest price history entry for each bakugan
    const latestPriceHistories = await PriceHistory.aggregate([
      { 
        $match: { 
          bakuganId: { 
            $in: validBakuganIds.map(id => new mongoose.Types.ObjectId(id)) 
          } 
        } 
      },
      { $sort: { timestamp: -1, _id: -1 } },
      { 
        $group: {
          _id: "$bakuganId",
          bakuganId: { $first: "$bakuganId" },
          price: { $first: "$price" },
          timestamp: { $first: "$timestamp" },
          notes: { $first: "$notes" },
          referenceUri: { $first: "$referenceUri" },
          difficultyOfObtaining: { $first: "$difficultyOfObtaining" }
        }
      }
    ]);
    
    return NextResponse.json(latestPriceHistories);
  } catch (error: any) {
    console.error('Error fetching latest price histories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch latest price histories', details: error.message },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { updateAllCurrentPrices } from '@/app/lib/utils/updateCurrentPrice';

// POST /api/admin/update-current-prices - Update current prices for all Bakugan
export async function POST(request: NextRequest) {
  try {
    console.log('Starting bulk current price update...');
    const successCount = await updateAllCurrentPrices();

    return NextResponse.json({
      message: 'Current prices updated successfully',
      updatedCount: successCount
    });
  } catch (error: any) {
    console.error('Error updating current prices:', error);
    return NextResponse.json(
      { error: 'Failed to update current prices', details: error.message },
      { status: 500 }
    );
  }
}

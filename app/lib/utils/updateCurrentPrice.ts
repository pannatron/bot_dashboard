import connectDB from '@/app/lib/mongodb';
import Bakugan from '@/app/lib/models/Bakugan';
import PriceHistory, { IPriceHistory } from '@/app/lib/models/PriceHistory';

/**
 * Updates the current price of a Bakugan based on its latest price history entry
 * @param bakuganId - The ID of the Bakugan to update
 * @returns Promise<boolean> - Returns true if update was successful
 */
export async function updateCurrentPrice(bakuganId: string): Promise<boolean> {
  try {
    await connectDB();

    // Get the latest price history entry for this Bakugan
    const latestPriceHistory = await PriceHistory.findOne({ 
      bakuganId: bakuganId 
    })
    .sort({ timestamp: -1, _id: -1 })
    .lean() as IPriceHistory | null;

    if (!latestPriceHistory) {
      console.warn(`No price history found for Bakugan ${bakuganId}`);
      return false;
    }

    // Update the Bakugan's current price
    const result = await Bakugan.findByIdAndUpdate(
      bakuganId,
      { 
        currentPrice: latestPriceHistory.price,
        date: latestPriceHistory.timestamp
      },
      { new: true }
    );

    if (!result) {
      console.error(`Bakugan ${bakuganId} not found`);
      return false;
    }

    console.log(`Updated current price for Bakugan ${bakuganId} to ${latestPriceHistory.price}`);
    return true;
  } catch (error) {
    console.error(`Error updating current price for Bakugan ${bakuganId}:`, error);
    return false;
  }
}

/**
 * Updates current prices for multiple Bakugan
 * @param bakuganIds - Array of Bakugan IDs to update
 * @returns Promise<number> - Returns the number of successfully updated Bakugan
 */
export async function updateMultipleCurrentPrices(bakuganIds: string[]): Promise<number> {
  let successCount = 0;
  
  for (const bakuganId of bakuganIds) {
    const success = await updateCurrentPrice(bakuganId);
    if (success) {
      successCount++;
    }
  }
  
  return successCount;
}

/**
 * Updates current prices for all Bakugan (use with caution)
 * @returns Promise<number> - Returns the number of successfully updated Bakugan
 */
export async function updateAllCurrentPrices(): Promise<number> {
  try {
    await connectDB();

    // Get all Bakugan IDs
    const allBakugan = await Bakugan.find({}, { _id: 1 }).lean();
    const bakuganIds = allBakugan.map(b => (b._id as any).toString());

    console.log(`Updating current prices for ${bakuganIds.length} Bakugan...`);
    
    const successCount = await updateMultipleCurrentPrices(bakuganIds);
    
    console.log(`Successfully updated ${successCount} out of ${bakuganIds.length} Bakugan`);
    return successCount;
  } catch (error) {
    console.error('Error updating all current prices:', error);
    return 0;
  }
}

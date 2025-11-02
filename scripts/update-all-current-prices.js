require('dotenv').config({ path: '.env.local' });

const { MongoClient } = require('mongodb');

// MongoDB connection string - update this with your actual connection string
const MONGODB_URI = process.env.MONGODB_URI;

async function updateAllCurrentPrices() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db();
    const bakuganCollection = db.collection('bakugans');
    const priceHistoryCollection = db.collection('pricehistories');
    
    // Get all Bakugan
    const allBakugan = await bakuganCollection.find({}).toArray();
    console.log(`Found ${allBakugan.length} Bakugan to update`);
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const bakugan of allBakugan) {
      try {
        // Get the latest price history entry for this Bakugan
        const latestPriceHistory = await priceHistoryCollection.findOne(
          { bakuganId: bakugan._id },
          { sort: { timestamp: -1, _id: -1 } }
        );
        
        if (latestPriceHistory) {
          // Update the Bakugan's current price
          await bakuganCollection.updateOne(
            { _id: bakugan._id },
            { 
              $set: { 
                currentPrice: latestPriceHistory.price,
                date: latestPriceHistory.timestamp
              }
            }
          );
          
          console.log(`✓ Updated ${bakugan.names[0]} (${bakugan._id}) - Price: ${latestPriceHistory.price}`);
          successCount++;
        } else {
          console.log(`⚠ No price history found for ${bakugan.names[0]} (${bakugan._id})`);
        }
      } catch (error) {
        console.error(`✗ Error updating ${bakugan.names[0]} (${bakugan._id}):`, error.message);
        errorCount++;
      }
    }
    
    console.log('\n=== Update Summary ===');
    console.log(`Successfully updated: ${successCount}`);
    console.log(`Errors: ${errorCount}`);
    console.log(`Total processed: ${allBakugan.length}`);
    
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
  } finally {
    await client.close();
    console.log('Disconnected from MongoDB');
  }
}

// Run the script
updateAllCurrentPrices().catch(console.error);

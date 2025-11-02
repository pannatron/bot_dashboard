require('dotenv').config({ path: '.env.local' });
const { MongoClient } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('MONGODB_URI environment variable is not set');
  process.exit(1);
}

async function updateAuctionStatus() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db();
    const auctionsCollection = db.collection('auctions');
    
    const now = new Date();
    
    // Update pending auctions to active if start time has passed
    const pendingToActive = await auctionsCollection.updateMany(
      {
        status: 'pending',
        startTime: { $lte: now }
      },
      {
        $set: { status: 'active' }
      }
    );
    
    console.log(`Updated ${pendingToActive.modifiedCount} auctions from pending to active`);
    
    // Update active auctions to completed if end time has passed
    const activeToCompleted = await auctionsCollection.updateMany(
      {
        status: 'active',
        endTime: { $lte: now }
      },
      {
        $set: { status: 'completed' }
      }
    );
    
    console.log(`Updated ${activeToCompleted.modifiedCount} auctions from active to completed`);
    
  } catch (error) {
    console.error('Error updating auction status:', error);
  } finally {
    await client.close();
    console.log('Disconnected from MongoDB');
  }
}

// Run the script
updateAuctionStatus();

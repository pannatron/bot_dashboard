const { MongoClient } = require('mongodb');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable inside .env.local');
}

async function removeDuplicateTransactions() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db();
    const collection = db.collection('transactions');
    
    // Find duplicate bid_loss_refund transactions
    const duplicates = await collection.aggregate([
      {
        $match: {
          type: { $in: ['bid_loss_refund', 'bid_refund'] },
          auction: { $exists: true }
        }
      },
      {
        $group: {
          _id: {
            user: '$user',
            type: '$type',
            auction: '$auction'
          },
          count: { $sum: 1 },
          docs: { $push: '$_id' }
        }
      },
      {
        $match: {
          count: { $gt: 1 }
        }
      }
    ]).toArray();
    
    console.log(`Found ${duplicates.length} groups of duplicate transactions`);
    
    let totalRemoved = 0;
    
    for (const duplicate of duplicates) {
      // Keep the first document, remove the rest
      const docsToRemove = duplicate.docs.slice(1);
      
      if (docsToRemove.length > 0) {
        const result = await collection.deleteMany({
          _id: { $in: docsToRemove }
        });
        
        totalRemoved += result.deletedCount;
        console.log(`Removed ${result.deletedCount} duplicate transactions for user ${duplicate._id.user}, type ${duplicate._id.type}, auction ${duplicate._id.auction}`);
      }
    }
    
    console.log(`Total duplicate transactions removed: ${totalRemoved}`);
    
    // Verify the results
    const remainingDuplicates = await collection.aggregate([
      {
        $match: {
          type: { $in: ['bid_loss_refund', 'bid_refund'] },
          auction: { $exists: true }
        }
      },
      {
        $group: {
          _id: {
            user: '$user',
            type: '$type',
            auction: '$auction'
          },
          count: { $sum: 1 }
        }
      },
      {
        $match: {
          count: { $gt: 1 }
        }
      }
    ]).toArray();
    
    console.log(`Remaining duplicate groups: ${remainingDuplicates.length}`);
    
  } catch (error) {
    console.error('Error removing duplicate transactions:', error);
  } finally {
    await client.close();
    console.log('Disconnected from MongoDB');
  }
}

// Run the script
removeDuplicateTransactions().catch(console.error);

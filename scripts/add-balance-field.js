require('dotenv').config({ path: '.env.local' });
const { MongoClient } = require('mongodb');

async function addBalanceField() {
  const uri = process.env.MONGODB_URI;
  
  if (!uri) {
    console.error('MONGODB_URI environment variable is not set');
    process.exit(1);
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();
    console.log('Connected to MongoDB');

    const db = client.db();
    const usersCollection = db.collection('users');

    // Update all users that don't have a balance field
    const result = await usersCollection.updateMany(
      { balance: { $exists: false } },
      { $set: { balance: 0 } }
    );

    console.log(`Updated ${result.modifiedCount} users with balance field`);

    // Also update users that have null or undefined balance
    const result2 = await usersCollection.updateMany(
      { $or: [{ balance: null }, { balance: undefined }] },
      { $set: { balance: 0 } }
    );

    console.log(`Updated ${result2.modifiedCount} users with null/undefined balance`);

    // Show current users with their balance
    const users = await usersCollection.find({}, { 
      projection: { username: 1, email: 1, balance: 1, isAdmin: 1 } 
    }).toArray();

    console.log('\nCurrent users:');
    users.forEach(user => {
      console.log(`- ${user.username} (${user.email}): ฿${user.balance || 0} ${user.isAdmin ? '[Admin]' : ''}`);
    });

  } catch (error) {
    console.error('Error updating users:', error);
  } finally {
    await client.close();
    console.log('\nDisconnected from MongoDB');
  }
}

addBalanceField();

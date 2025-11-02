const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb+srv://luckie00215:ApXL2maccIjjyTBr@bakumania.unksv.mongodb.net';

async function addKYCFields() {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    console.log('Connected to MongoDB');

    const db = client.db();
    const usersCollection = db.collection('users');

    // Update all users to add KYC fields if they don't exist
    const result = await usersCollection.updateMany(
      {
        $or: [
          { kycStatus: { $exists: false } },
          { kycDocumentUrl: { $exists: false } },
          { kycSubmittedAt: { $exists: false } },
          { kycReviewedAt: { $exists: false } },
          { kycReviewedBy: { $exists: false } },
          { kycRejectionReason: { $exists: false } }
        ]
      },
      {
        $set: {
          kycStatus: 'pending'
        },
        $unset: {
          kycDocumentUrl: '',
          kycSubmittedAt: '',
          kycReviewedAt: '',
          kycReviewedBy: '',
          kycRejectionReason: ''
        }
      }
    );

    console.log(`Updated ${result.modifiedCount} users with KYC fields`);

    // Show some sample users to verify
    const sampleUsers = await usersCollection.find({}).limit(3).toArray();
    console.log('Sample users after update:');
    sampleUsers.forEach(user => {
      console.log(`- ${user.username}: kycStatus = ${user.kycStatus}`);
    });

  } catch (error) {
    console.error('Error updating users:', error);
  } finally {
    await client.close();
    console.log('Disconnected from MongoDB');
  }
}

// Run the script
addKYCFields().catch(console.error);

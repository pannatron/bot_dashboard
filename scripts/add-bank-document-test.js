const { MongoClient } = require('mongodb');

async function addBankDocumentTest() {
  const uri = 'mongodb+srv://luckie00215:ApXL2maccIjjyTBr@bakumania.unksv.mongodb.net';
  const client = new MongoClient(uri);

  try {
    await client.connect();
    console.log('Connected to MongoDB');

    const db = client.db();
    const users = db.collection('users');

    // Find user Songkarn
    const user = await users.findOne({ username: 'Songkarn' });
    
    if (!user) {
      console.log('User Songkarn not found');
      return;
    }

    console.log('Current user data:', {
      username: user.username,
      kycStatus: user.kycStatus,
      kycDocumentUrl: user.kycDocumentUrl,
      kycBankDocumentUrl: user.kycBankDocumentUrl
    });

    // Add a test bank document URL
    const result = await users.updateOne(
      { username: 'Songkarn' },
      {
        $set: {
          kycBankDocumentUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          kycStatus: 'submitted',
          kycSubmittedAt: new Date()
        }
      }
    );

    console.log('Update result:', result);
    
    // Verify the update
    const updatedUser = await users.findOne({ username: 'Songkarn' });
    console.log('Updated user data:', {
      username: updatedUser.username,
      kycStatus: updatedUser.kycStatus,
      kycDocumentUrl: updatedUser.kycDocumentUrl,
      kycBankDocumentUrl: updatedUser.kycBankDocumentUrl
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.close();
  }
}

addBankDocumentTest();

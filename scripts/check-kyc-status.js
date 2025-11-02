const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

// User schema (simplified for this script)
const UserSchema = new mongoose.Schema({
  username: String,
  email: String,
  kycStatus: {
    type: String,
    enum: ['pending', 'submitted', 'approved', 'rejected'],
    default: 'pending',
  },
  kycDocumentUrl: String,
  kycBankDocumentUrl: String,
  kycSubmittedAt: Date,
  kycReviewedAt: Date,
  kycReviewedBy: String,
  kycRejectionReason: String,
  bankName: String,
  branchName: String,
  accountName: String,
  accountNumber: String,
  kycStep: Number,
  balance: Number,
  subscriptionPlan: String,
  isVerified: Boolean,
  createdAt: Date,
  updatedAt: Date,
}, { timestamps: true });

const User = mongoose.model('User', UserSchema);

async function checkKYCStatus(username) {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Find user by username (case-insensitive)
    const user = await User.findOne({ 
      username: { $regex: new RegExp(`^${username}$`, 'i') } 
    });

    if (!user) {
      console.log(`❌ User "${username}" not found`);
      return;
    }

    console.log('\n=== KYC Status Report ===');
    console.log(`👤 Username: ${user.username}`);
    console.log(`📧 Email: ${user.email || 'N/A'}`);
    console.log(`📅 Account Created: ${user.createdAt ? user.createdAt.toLocaleString('th-TH') : 'N/A'}`);
    console.log(`✅ Email Verified: ${user.isVerified ? 'Yes' : 'No'}`);
    console.log(`💰 Balance: ${user.balance || 0} THB`);
    console.log(`📋 Subscription: ${user.subscriptionPlan || 'free'}`);
    
    console.log('\n--- KYC Information ---');
    
    // KYC Status with emoji
    let statusEmoji = '';
    switch (user.kycStatus) {
      case 'pending': statusEmoji = '⏳'; break;
      case 'submitted': statusEmoji = '📋'; break;
      case 'approved': statusEmoji = '✅'; break;
      case 'rejected': statusEmoji = '❌'; break;
      default: statusEmoji = '❓'; break;
    }
    
    console.log(`${statusEmoji} KYC Status: ${user.kycStatus.toUpperCase()}`);
    console.log(`📊 KYC Step: ${user.kycStep || 1}/2`);
    
    if (user.kycSubmittedAt) {
      console.log(`📤 Submitted: ${user.kycSubmittedAt.toLocaleString('th-TH')}`);
    }
    
    if (user.kycReviewedAt) {
      console.log(`👀 Reviewed: ${user.kycReviewedAt.toLocaleString('th-TH')}`);
      if (user.kycReviewedBy) {
        console.log(`👨‍💼 Reviewed By: ${user.kycReviewedBy}`);
      }
    }
    
    if (user.kycRejectionReason) {
      console.log(`❌ Rejection Reason: ${user.kycRejectionReason}`);
    }
    
    console.log('\n--- Documents ---');
    console.log(`🆔 Identity Document: ${user.kycDocumentUrl ? '✅ Uploaded' : '❌ Not uploaded'}`);
    console.log(`🏦 Bank Document: ${user.kycBankDocumentUrl ? '✅ Uploaded' : '❌ Not uploaded'}`);
    
    if (user.bankName || user.branchName || user.accountName || user.accountNumber) {
      console.log('\n--- Bank Information ---');
      if (user.bankName) console.log(`🏦 Bank: ${user.bankName}`);
      if (user.branchName) console.log(`🏢 Branch: ${user.branchName}`);
      if (user.accountName) console.log(`👤 Account Name: ${user.accountName}`);
      if (user.accountNumber) console.log(`🔢 Account Number: ${user.accountNumber}`);
    }
    
    // Summary
    console.log('\n=== Summary ===');
    if (user.kycStatus === 'approved') {
      console.log('🎉 KYC is APPROVED - User can use all features');
    } else if (user.kycStatus === 'submitted') {
      console.log('⏳ KYC is SUBMITTED - Waiting for admin review');
    } else if (user.kycStatus === 'rejected') {
      console.log('❌ KYC is REJECTED - User needs to resubmit');
    } else {
      console.log('⏳ KYC is PENDING - User has not completed KYC process');
    }

  } catch (error) {
    console.error('Error checking KYC status:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

// Get username from command line arguments
const username = process.argv[2];

if (!username) {
  console.log('Usage: node scripts/check-kyc-status.js <username>');
  console.log('Example: node scripts/check-kyc-status.js JengPeng');
  process.exit(1);
}

checkKYCStatus(username);

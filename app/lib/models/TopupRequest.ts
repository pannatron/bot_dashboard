import mongoose from 'mongoose';

const TopupRequestSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  userEmail: {
    type: String,
    required: true
  },
  userName: {
    type: String,
    required: true
  },
  userBankInfo: {
    bankName: String,
    accountName: String,
    accountNumber: String,
    branchName: String
  },
  amount: {
    type: Number,
    required: true,
    min: 100
  },
  transferDate: {
    type: Date,
    required: true
  },
  slipFileName: {
    type: String,
    required: true
  },
  slipPath: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  adminNotes: {
    type: String,
    default: null
  },
  processedBy: {
    type: String, // Store admin email as string
    default: null
  },
  processedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Index for efficient queries
TopupRequestSchema.index({ userId: 1, createdAt: -1 });
TopupRequestSchema.index({ status: 1, createdAt: -1 });

const TopupRequest = mongoose.models.TopupRequest || mongoose.model('TopupRequest', TopupRequestSchema);

export default TopupRequest;

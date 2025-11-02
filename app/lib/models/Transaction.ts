import mongoose, { Document, Schema } from 'mongoose';
import { IUser } from './User';
import { IAuction } from './Auction';
import { IPostAuction } from './PostAuction';

export interface ITransaction extends Document {
  user: mongoose.Types.ObjectId | IUser;
  type: 'deposit' | 'withdraw' | 'bid_deposit' | 'bid_refund' | 'payment_received' | 'auction_completed' | 'bid_loss_refund' | 'payment' | 'topup_request' | 'topup' | 'seller_payout' | 'platform_fee' | 'blindbox_purchase';
  amount: number;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  description: string;
  auction?: mongoose.Types.ObjectId | IAuction;
  relatedAuction?: mongoose.Types.ObjectId | IAuction;
  relatedPostAuction?: mongoose.Types.ObjectId | IPostAuction;
  relatedTransactionId?: mongoose.Types.ObjectId;
  metadata?: {
    bidAmount?: number;
    depositPercentage?: number;
    paymentMethod?: string;
    bankAccount?: string;
    confirmationRequired?: boolean;
    originalDepositAmount?: number;
    refundAmount?: number;
    refundPercentage?: number;
    topupRequestId?: mongoose.Types.ObjectId;
    transferDate?: Date;
    slipFileName?: string;
    processedBy?: string;
    adminNotes?: string;
    blindBoxId?: mongoose.Types.ObjectId;
    slotNumber?: number;
    blindBoxTitle?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  type: {
    type: String,
    enum: ['deposit', 'withdraw', 'bid_deposit', 'bid_refund', 'payment_received', 'auction_completed', 'bid_loss_refund', 'payment', 'topup_request', 'topup', 'seller_payout', 'platform_fee', 'blindbox_purchase'],
    required: true,
  },
    amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'cancelled'],
      default: 'pending',
    },
    description: {
      type: String,
      required: true,
    },
    auction: {
      type: Schema.Types.ObjectId,
      ref: 'Auction',
    },
    relatedAuction: {
      type: Schema.Types.ObjectId,
      ref: 'Auction',
    },
    relatedPostAuction: {
      type: Schema.Types.ObjectId,
      ref: 'PostAuction',
    },
    relatedTransactionId: {
      type: Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    metadata: {
      bidAmount: Number,
      depositPercentage: Number,
      paymentMethod: String,
      bankAccount: String,
      confirmationRequired: Boolean,
      originalDepositAmount: Number,
      refundAmount: Number,
      refundPercentage: Number,
      topupRequestId: {
        type: Schema.Types.ObjectId,
        ref: 'TopupRequest'
      },
      transferDate: Date,
      slipFileName: String,
      processedBy: String,
      adminNotes: String,
      blindBoxId: {
        type: Schema.Types.ObjectId,
        ref: 'BlindBox'
      },
      slotNumber: Number,
      blindBoxTitle: String,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

// Create indexes for frequently queried fields
TransactionSchema.index({ user: 1 });
TransactionSchema.index({ type: 1 });
TransactionSchema.index({ status: 1 });
TransactionSchema.index({ auction: 1 });
TransactionSchema.index({ createdAt: -1 });
TransactionSchema.index({ user: 1, createdAt: -1 });

// Create unique compound index to prevent duplicate bid_loss_refund transactions
TransactionSchema.index(
  { user: 1, type: 1, auction: 1 },
  { 
    unique: true,
    partialFilterExpression: { 
      type: { $in: ['bid_loss_refund', 'bid_refund'] },
      auction: { $exists: true }
    }
  }
);

const Transaction = mongoose.models.Transaction || mongoose.model<ITransaction>('Transaction', TransactionSchema);

export default Transaction;

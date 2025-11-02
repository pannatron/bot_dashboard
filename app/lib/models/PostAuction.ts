import mongoose, { Document, Schema } from 'mongoose';
import { IUser } from './User';
import { IAuction } from './Auction';

export interface IMessage {
  sender: mongoose.Types.ObjectId | IUser;
  message: string;
  timestamp: Date;
  isRead: boolean;
}

export interface IEvidence {
  type: 'image' | 'document';
  url: string;
  description?: string;
  uploadedAt: Date;
}

export interface IPostAuction extends Document {
  auction: mongoose.Types.ObjectId | IAuction;
  buyer: mongoose.Types.ObjectId | IUser;
  seller: mongoose.Types.ObjectId | IUser;
  status: 'payment_pending' | 'payment_confirmed' | 'shipped' | 'delivered' | 'completed' | 'disputed' | 'cancelled' | 'awaiting_return' | 'under_review';
  paymentConfirmedAt?: Date;
  paymentDeadline: Date;
  trackingNumber?: string;
  packagingVideoUrl?: string;
  packagingVideoUploadedAt?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  completedAt?: Date;
  disputeReason?: string;
  disputeEvidence?: IEvidence[];
  disputeCreatedAt?: Date;
  disputeResolvedAt?: Date;
  disputeResolvedBy?: mongoose.Types.ObjectId | IUser;
  disputeResolution?: string;
  disputeStatus?: 'pending' | 'rejected' | 'return_requested' | 'partial_refund' | 'resolved';
  disputeRejectionReason?: string;
  partialRefundAmount?: number;
  partialRefundReason?: string;
  returnTrackingNumber?: string;
  returnPackagingVideoUrl?: string;
  returnUnboxingVideoUrl?: string;
  returnRequestedAt?: Date;
  returnShippedAt?: Date;
  returnReceivedAt?: Date;
  autoCompletedAt?: Date;
  platformFeeDeducted?: boolean;
  platformFeeAmount?: number;
  sellerPayoutAmount?: number;
  sellerPayoutAt?: Date;
  messages: IMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  sender: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  message: {
    type: String,
    required: true,
    maxlength: 1000,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
});

const EvidenceSchema = new Schema<IEvidence>({
  type: {
    type: String,
    enum: ['image', 'document', 'video'],
    required: true,
  },
  url: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    maxlength: 500,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

const PostAuctionSchema = new Schema<IPostAuction>(
  {
    auction: {
      type: Schema.Types.ObjectId,
      ref: 'Auction',
      required: true,
      unique: true,
    },
    buyer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    seller: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['payment_pending', 'payment_confirmed', 'shipped', 'delivered', 'completed', 'disputed', 'cancelled', 'awaiting_return', 'under_review'],
      default: 'payment_pending',
    },
    paymentConfirmedAt: {
      type: Date,
    },
    paymentDeadline: {
      type: Date,
      required: true,
    },
    trackingNumber: {
      type: String,
      trim: true,
    },
    packagingVideoUrl: {
      type: String,
      trim: true,
    },
    packagingVideoUploadedAt: {
      type: Date,
    },
    shippedAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    disputeReason: {
      type: String,
      maxlength: 1000,
    },
    disputeEvidence: [EvidenceSchema],
    disputeCreatedAt: {
      type: Date,
    },
    disputeResolvedAt: {
      type: Date,
    },
    disputeResolvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    disputeResolution: {
      type: String,
      maxlength: 1000,
    },
    disputeStatus: {
      type: String,
      enum: ['pending', 'rejected', 'return_requested', 'partial_refund', 'resolved'],
      default: 'pending',
    },
    disputeRejectionReason: {
      type: String,
      maxlength: 1000,
    },
    partialRefundAmount: {
      type: Number,
      min: 0,
    },
    partialRefundReason: {
      type: String,
      maxlength: 1000,
    },
    returnTrackingNumber: {
      type: String,
      trim: true,
    },
    returnPackagingVideoUrl: {
      type: String,
      trim: true,
    },
    returnUnboxingVideoUrl: {
      type: String,
      trim: true,
    },
    returnRequestedAt: {
      type: Date,
    },
    returnShippedAt: {
      type: Date,
    },
    returnReceivedAt: {
      type: Date,
    },
    autoCompletedAt: {
      type: Date,
    },
    platformFeeDeducted: {
      type: Boolean,
      default: false,
    },
    platformFeeAmount: {
      type: Number,
      min: 0,
    },
    sellerPayoutAmount: {
      type: Number,
      min: 0,
    },
    sellerPayoutAt: {
      type: Date,
    },
    messages: [MessageSchema],
  },
  {
    timestamps: true,
    strict: true,
  }
);

// Create indexes for frequently queried fields
// Note: auction field already has unique index from unique: true
PostAuctionSchema.index({ buyer: 1 });
PostAuctionSchema.index({ seller: 1 });
PostAuctionSchema.index({ status: 1 });
PostAuctionSchema.index({ paymentDeadline: 1 });
PostAuctionSchema.index({ 'messages.sender': 1 });
PostAuctionSchema.index({ disputeCreatedAt: 1 });
PostAuctionSchema.index({ autoCompletedAt: 1 });
PostAuctionSchema.index({ platformFeeDeducted: 1 });

const PostAuction = mongoose.models.PostAuction || mongoose.model<IPostAuction>('PostAuction', PostAuctionSchema);

export default PostAuction;

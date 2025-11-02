import mongoose, { Document, Schema } from 'mongoose';
import { IBakugan } from './Bakugan';
import { IUser } from './User';

export interface IBid {
  user: mongoose.Types.ObjectId | IUser;
  amount: number;
  timestamp: Date;
  depositPaid?: boolean;
  depositAmount?: number;
}

export interface IDeposit {
  user: mongoose.Types.ObjectId | IUser;
  amount: number;
  bidAmount: number;
  status: 'pending' | 'paid' | 'refunded';
  createdAt: Date;
}

export interface IAuction extends Document {
  bakugan: mongoose.Types.ObjectId | IBakugan;
  seller: mongoose.Types.ObjectId | IUser;
  startingPrice: number;
  currentPrice: number;
  bidStep: number;
  startTime: Date;
  endTime: Date;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  bids: IBid[];
  deposits: IDeposit[];
  winner?: mongoose.Types.ObjectId | IUser;
  createdAt: Date;
  updatedAt: Date;
}

const BidSchema = new Schema<IBid>({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  depositPaid: {
    type: Boolean,
    default: false,
  },
  depositAmount: {
    type: Number,
    default: 0,
  },
});

const DepositSchema = new Schema<IDeposit>({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  bidAmount: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'refunded'],
    default: 'pending',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const AuctionSchema = new Schema<IAuction>(
  {
    bakugan: {
      type: Schema.Types.ObjectId,
      ref: 'Bakugan',
      required: true,
    },
    seller: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    startingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    currentPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bidStep: {
      type: Number,
      required: true,
      min: 0.01,
      default: 1,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'completed', 'cancelled'],
      default: 'pending',
    },
    bids: [BidSchema],
    deposits: [DepositSchema],
    winner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

// Create indexes for frequently queried fields
AuctionSchema.index({ status: 1 });
AuctionSchema.index({ bakugan: 1 });
AuctionSchema.index({ seller: 1 });
AuctionSchema.index({ endTime: 1 });
AuctionSchema.index({ startTime: 1 });
AuctionSchema.index({ currentPrice: 1 });
AuctionSchema.index({ 'bids.user': 1 });
AuctionSchema.index({ 'deposits.user': 1 });
AuctionSchema.index({ winner: 1 });

// Compound indexes for better query performance
AuctionSchema.index({ status: 1, createdAt: -1 });
AuctionSchema.index({ status: 1, startTime: 1 });
AuctionSchema.index({ status: 1, endTime: 1 });
AuctionSchema.index({ seller: 1, status: 1 });
AuctionSchema.index({ bakugan: 1, status: 1 });

// Text index for search functionality (if needed in future)
// AuctionSchema.index({ '$**': 'text' });

// Pre-save hook to ensure required fields and business logic
AuctionSchema.pre('save', function (next) {
  // Ensure end time is after start time
  if (this.endTime <= this.startTime) {
    return next(new Error('End time must be after start time'));
  }

  // Ensure current price is at least the starting price
  if (this.currentPrice < this.startingPrice) {
    this.currentPrice = this.startingPrice;
  }

  next();
});

const Auction = mongoose.models.Auction || mongoose.model<IAuction>('Auction', AuctionSchema);

export default Auction;

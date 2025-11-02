import mongoose, { Document, Schema } from 'mongoose';
import { IUser } from './User';
import { IBlindBox } from './BlindBox';

export interface IBlindBoxShipment {
  slotNumber: number;
  userId: mongoose.Types.ObjectId | IUser;
  bakuganId: mongoose.Types.ObjectId;
  bakuganName: string;
  bakuganImage: string;
  status: 'payment_pending' | 'payment_confirmed' | 'shipped' | 'delivered' | 'completed' | 'disputed' | 'cancelled';
  trackingNumber?: string;
  shippedAt?: Date;
  deliveredAt?: Date;
  completedAt?: Date;
  disputeReason?: string;
  disputeCreatedAt?: Date;
}

export interface IMessage {
  sender: mongoose.Types.ObjectId | IUser;
  message: string;
  timestamp: Date;
  isRead: boolean;
}

export interface IPostBlindBox extends Document {
  blindBox: mongoose.Types.ObjectId | IBlindBox;
  creator: mongoose.Types.ObjectId | IUser;
  shipments: IBlindBoxShipment[];
  messages: IMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const BlindBoxShipmentSchema = new Schema<IBlindBoxShipment>({
  slotNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
  },
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  bakuganId: {
    type: Schema.Types.ObjectId,
    ref: 'Bakugan',
    required: true,
  },
  bakuganName: {
    type: String,
    required: true,
  },
  bakuganImage: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['payment_pending', 'payment_confirmed', 'shipped', 'delivered', 'completed', 'disputed', 'cancelled'],
    default: 'payment_confirmed', // BlindBox users already paid
  },
  trackingNumber: {
    type: String,
    trim: true,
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
  disputeCreatedAt: {
    type: Date,
  },
}, { _id: false });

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

const PostBlindBoxSchema = new Schema<IPostBlindBox>(
  {
    blindBox: {
      type: Schema.Types.ObjectId,
      ref: 'BlindBox',
      required: true,
      unique: true,
    },
    creator: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    shipments: [BlindBoxShipmentSchema],
    messages: [MessageSchema],
  },
  {
    timestamps: true,
    strict: true,
  }
);

// Create indexes
PostBlindBoxSchema.index({ creator: 1 });
PostBlindBoxSchema.index({ 'shipments.userId': 1 });
PostBlindBoxSchema.index({ 'shipments.status': 1 });

const PostBlindBox = mongoose.models.PostBlindBox || mongoose.model<IPostBlindBox>('PostBlindBox', PostBlindBoxSchema);

export default PostBlindBox;

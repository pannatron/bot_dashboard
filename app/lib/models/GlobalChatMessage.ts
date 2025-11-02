import mongoose from 'mongoose';

export interface IGlobalChatMessage {
  _id: string;
  roomId: mongoose.Types.ObjectId | string;
  sender: {
    _id: mongoose.Types.ObjectId | string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
  message: string;
  timestamp: Date;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: mongoose.Types.ObjectId | string;
}

const GlobalChatMessageSchema = new mongoose.Schema({
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GlobalChatRoom',
    required: true,
    index: true
  },
  sender: {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    name: {
      type: String,
      required: true
    },
    email: {
      type: String,
      required: true
    },
    isAdmin: {
      type: Boolean,
      default: false
    }
  },
  message: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  },
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Index for efficient querying
GlobalChatMessageSchema.index({ roomId: 1, timestamp: -1 });
GlobalChatMessageSchema.index({ 'sender._id': 1, timestamp: -1 });

export default mongoose.models.GlobalChatMessage || mongoose.model('GlobalChatMessage', GlobalChatMessageSchema);

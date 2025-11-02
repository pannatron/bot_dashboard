import mongoose, { Document, Schema } from 'mongoose';

export interface IBlindBoxSlot {
  slotNumber: number; // 1-10
  userId?: mongoose.Types.ObjectId;
  username?: string;
  isPaid: boolean;
  paidAt?: Date;
  assignedBakuganId?: mongoose.Types.ObjectId;
  assignedAt?: Date;
}

export interface IBlindBox extends Document {
  title: string;
  description?: string;
  creatorId: mongoose.Types.ObjectId;
  creatorName: string;
  bakuganItems: {
    bakuganId: mongoose.Types.ObjectId;
    name: string;
    imageUrl: string; // รูปหน้าปก (จาก Bakugan หลัก)
    imageUrls?: string[]; // รูปเพิ่มเติมที่ upload ตอนสร้าง blind box
    price: number;
    isRare: boolean; // 1.5x above average
    videoUrl?: string; // วิดีโอ (ถ้ามี)
    description?: string; // คำอธิบาย (ถ้ามี)
  }[];
  totalValue: number; // Sum of all bakugan prices
  averageValue: number; // totalValue / 10
  pricePerSlot: number; // (totalValue + 20% profit) / 10
  profitMargin: number; // 20% of totalValue
  slots: IBlindBoxSlot[];
  status: 'active' | 'completed' | 'cancelled';
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const BlindBoxSlotSchema = new Schema<IBlindBoxSlot>({
  slotNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
  },
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  username: {
    type: String,
  },
  isPaid: {
    type: Boolean,
    default: false,
  },
  paidAt: {
    type: Date,
  },
  assignedBakuganId: {
    type: Schema.Types.ObjectId,
    ref: 'Bakugan',
  },
  assignedAt: {
    type: Date,
  },
}, { _id: false });

const BlindBoxSchema = new Schema<IBlindBox>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    creatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    creatorName: {
      type: String,
      required: true,
    },
    bakuganItems: [{
      bakuganId: {
        type: Schema.Types.ObjectId,
        ref: 'Bakugan',
        required: true,
      },
      name: {
        type: String,
        required: true,
      },
      imageUrl: {
        type: String,
      },
      imageUrls: [{
        type: String,
      }],
      price: {
        type: Number,
        required: true,
      },
      isRare: {
        type: Boolean,
        default: false,
      },
      videoUrl: {
        type: String,
      },
      description: {
        type: String,
        trim: true,
      },
    }],
    totalValue: {
      type: Number,
      required: true,
    },
    averageValue: {
      type: Number,
      required: true,
    },
    pricePerSlot: {
      type: Number,
      required: true,
    },
    profitMargin: {
      type: Number,
      required: true,
    },
    slots: {
      type: [BlindBoxSlotSchema],
      required: true,
      validate: {
        validator: function(v: IBlindBoxSlot[]) {
          return v.length === 10;
        },
        message: 'BlindBox must have exactly 10 slots'
      }
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'cancelled'],
      default: 'active',
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
BlindBoxSchema.index({ status: 1, createdAt: -1 });
BlindBoxSchema.index({ creatorId: 1 });
BlindBoxSchema.index({ 'slots.userId': 1 });

const BlindBox = mongoose.models.BlindBox || mongoose.model<IBlindBox>('BlindBox', BlindBoxSchema);

export default BlindBox;

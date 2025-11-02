import mongoose, { Document, Schema } from 'mongoose';
import crypto from 'crypto';

export interface IShippingAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  province: string;
  district: string;
  subDistrict: string;
  postalCode: string;
  notes?: string;
  updatedAt: Date;
}

export interface IUser extends Document {
  username: string;
  email?: string;
  passwordHash?: string;
  salt?: string;
  isAdmin: boolean;
  provider?: string;
  providerAccountId?: string;
  name?: string;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
  otp?: string;
  otpExpiry?: Date;
  isVerified: boolean;
  subscriptionPlan?: 'free' | 'pro' | 'elite';
  subscriptionExpiry?: Date;
  balance: number;
  kycStatus: 'pending' | 'submitted' | 'approved' | 'rejected';
  kycDocumentUrl?: string;
  kycBankDocumentUrl?: string;
  kycSubmittedAt?: Date;
  kycReviewedAt?: Date;
  kycReviewedBy?: string;
  kycRejectionReason?: string;
  // Bank verification fields
  bankName?: string;
  branchName?: string;
  accountName?: string;
  accountNumber?: string;
  kycStep?: number; // 1 for identity, 2 for bank verification
  shippingAddress?: IShippingAddress;
  globalChatNotifications?: {
    enabled: boolean;
    mutedRooms: string[];
  };
  setPassword: (password: string) => void;
  validatePassword: (password: string) => boolean;
  generateOTP: () => string;
  validateOTP: (otp: string) => boolean;
  addBalance: (amount: number) => void;
  deductBalance: (amount: number) => boolean;
}

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
    },
    passwordHash: {
      type: String,
    },
    salt: {
      type: String,
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    provider: {
      type: String,
    },
    providerAccountId: {
      type: String,
    },
    name: {
      type: String,
    },
    image: {
      type: String,
    },
    otp: {
      type: String,
    },
    otpExpiry: {
      type: Date,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    subscriptionPlan: {
      type: String,
      enum: ['free', 'pro', 'elite'],
      default: 'free',
    },
    subscriptionExpiry: {
      type: Date,
    },
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    kycStatus: {
      type: String,
      enum: ['pending', 'submitted', 'approved', 'rejected'],
      default: 'pending',
    },
    kycDocumentUrl: {
      type: String,
    },
    kycBankDocumentUrl: {
      type: String,
    },
    kycSubmittedAt: {
      type: Date,
    },
    kycReviewedAt: {
      type: Date,
    },
    kycReviewedBy: {
      type: String,
    },
    kycRejectionReason: {
      type: String,
    },
    // Bank verification fields
    bankName: {
      type: String,
    },
    branchName: {
      type: String,
    },
    accountName: {
      type: String,
    },
    accountNumber: {
      type: String,
    },
    kycStep: {
      type: Number,
      default: 1,
      min: 1,
      max: 2,
    },
    shippingAddress: {
      recipientName: { type: String },
      phone: { type: String },
      addressLine1: { type: String },
      addressLine2: { type: String },
      province: { type: String },
      district: { type: String },
      subDistrict: { type: String },
      postalCode: { type: String },
      notes: { type: String },
      updatedAt: { type: Date }
    },
    globalChatNotifications: {
      enabled: {
        type: Boolean,
        default: true
      },
      mutedRooms: [{
        type: String
      }]
    },
  },
  
  {
    timestamps: true,
    strict: true,
  }
);

// Method to set password
UserSchema.methods.setPassword = function(password: string) {
  this.salt = crypto.randomBytes(16).toString('hex');
  this.passwordHash = crypto
    .pbkdf2Sync(password, this.salt, 1000, 64, 'sha512')
    .toString('hex');
};

// Method to validate password
UserSchema.methods.validatePassword = function(password: string): boolean {
  if (!this.salt || !this.passwordHash) return false;
  
  const hash = crypto
    .pbkdf2Sync(password, this.salt, 1000, 64, 'sha512')
    .toString('hex');
  return this.passwordHash === hash;
};

// Method to generate OTP
UserSchema.methods.generateOTP = function(): string {
  // Generate a 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.otp = otp;
  
  // Set OTP expiry to 10 minutes from now
  this.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
  
  return otp;
};

// Method to validate OTP
UserSchema.methods.validateOTP = function(otp: string): boolean {
  console.log('Validating OTP:', { 
    providedOtp: otp, 
    storedOtp: this.otp, 
    otpExpiry: this.otpExpiry,
    currentTime: new Date(),
    isExpired: this.otpExpiry ? new Date() > this.otpExpiry : true,
    match: this.otp === otp
  });
  
  if (!this.otp || !this.otpExpiry) {
    console.log('Missing OTP or expiry');
    return false;
  }
  
  // Check if OTP is expired
  if (new Date() > this.otpExpiry) {
    console.log('OTP is expired');
    return false;
  }
  
  // Convert both to strings to ensure proper comparison
  const isMatch = String(this.otp) === String(otp);
  console.log('OTP comparison result:', isMatch);
  
  return isMatch;
};

// Method to add balance
UserSchema.methods.addBalance = function(amount: number): void {
  if (amount > 0) {
    this.balance = (this.balance || 0) + amount;
  }
};

// Method to deduct balance
UserSchema.methods.deductBalance = function(amount: number): boolean {
  if (amount <= 0) return false;
  if ((this.balance || 0) < amount) return false;
  
  this.balance = (this.balance || 0) - amount;
  return true;
};

// Create indexes
// Username index is already created by the schema definition with unique: true
UserSchema.index({ provider: 1, providerAccountId: 1 }, { sparse: true });

const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;

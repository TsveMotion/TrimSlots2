import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  _id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: 'superadmin' | 'admin' | 'business_owner' | 'staff' | 'customer';
  businessId?: mongoose.Types.ObjectId;
  avatar?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    sortCode: string;
  };
  balance?: number;
  commissionType?: 'percentage' | 'fixed' | 'full';
  commissionPercentage?: number;
  fixedCommission?: number;
}

const UserSchema = new Schema<IUser>({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: true,
  },
  firstName: {
    type: String,
    required: true,
  },
  lastName: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
  },
  role: {
    type: String,
    enum: ['superadmin', 'admin', 'business_owner', 'staff', 'customer'],
    default: 'customer',
  },
  businessId: {
    type: Schema.Types.ObjectId,
    ref: 'Business',
  },
  avatar: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  bankDetails: {
    bankName: String,
    accountNumber: String,
    sortCode: String,
  },
  balance: {
    type: Number,
    default: 0,
  },
  commissionType: {
    type: String,
    enum: ['percentage', 'fixed', 'full'],
    default: 'percentage',
  },
  commissionPercentage: {
    type: Number,
    default: 50, // Default 50% commission
    min: 0,
    max: 100,
  },
  fixedCommission: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

UserSchema.index({ businessId: 1 });

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

import mongoose, { Document, Schema } from 'mongoose';

export interface IBusiness extends Document {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  phone: string;
  email: string;
  website?: string;
  logo?: string;
  images?: string[];
  ownerId: mongoose.Types.ObjectId;
  settings: {
    timezone: string;
    currency: string;
    bookingAdvanceTime: number; // hours
    cancellationPolicy: string;
    workingHours: {
      [key: string]: {
        isOpen: boolean;
        openTime: string;
        closeTime: string;
      };
    };
  };
  stripeAccountId?: string;
  subscriptionStatus: 'trial' | 'active' | 'inactive' | 'cancelled';
  subscriptionPlan: 'basic' | 'premium' | 'enterprise';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessSchema = new Schema<IBusiness>({
  name: {
    type: String,
    required: true,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  description: {
    type: String,
  },
  address: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zipCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  phone: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  website: {
    type: String,
  },
  logo: {
    type: String,
  },
  images: [{
    type: String,
  }],
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  settings: {
    timezone: {
      type: String,
      default: 'America/New_York',
    },
    currency: {
      type: String,
      default: 'USD',
    },
    bookingAdvanceTime: {
      type: Number,
      default: 24,
    },
    cancellationPolicy: {
      type: String,
      default: 'Cancellations must be made at least 24 hours in advance.',
    },
    workingHours: {
      type: Map,
      of: {
        isOpen: { type: Boolean, default: true },
        openTime: { type: String, default: '09:00' },
        closeTime: { type: String, default: '18:00' },
      },
      default: {
        monday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
        tuesday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
        wednesday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
        thursday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
        friday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
        saturday: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
        sunday: { isOpen: false, openTime: '09:00', closeTime: '17:00' },
      },
    },
  },
  stripeAccountId: {
    type: String,
  },
  subscriptionStatus: {
    type: String,
    enum: ['trial', 'active', 'inactive', 'cancelled'],
    default: 'trial',
  },
  subscriptionPlan: {
    type: String,
    enum: ['basic', 'premium', 'enterprise'],
    default: 'basic',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

BusinessSchema.index({ ownerId: 1 });
BusinessSchema.index({ name: 1 });

export default mongoose.models.Business || mongoose.model<IBusiness>('Business', BusinessSchema);

import mongoose, { Schema } from 'mongoose';

// Define the commission settings schema
const commissionSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },
    // Platform fee (superadmin cut) - default 5%
    platformFeePercentage: {
      type: Number,
      default: 5,
      min: 0,
      max: 100,
    },
    // Default commission settings for staff
    defaultStaffCommissionType: {
      type: String,
      enum: ['percentage', 'fixed', 'full'],
      default: 'percentage',
    },
    // Default percentage if commission type is percentage
    defaultStaffCommissionPercentage: {
      type: Number,
      default: 50, // 50% of service price
      min: 0,
      max: 100,
    },
    // Default fixed amount if commission type is fixed
    defaultStaffFixedCommission: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Define the staff commission override schema (for individual staff members)
const staffCommissionSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },
    staffId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Commission type for this specific staff
    commissionType: {
      type: String,
      enum: ['percentage', 'fixed', 'full'],
      required: true,
    },
    // Percentage if commission type is percentage
    commissionPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    // Fixed amount if commission type is fixed
    fixedCommission: {
      type: Number,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Define the payout/withdrawal schema
const payoutSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'faster_payments', 'bacs'],
      default: 'bacs',
    },
    bankDetails: {
      bankName: String,
      accountNumber: String,
      sortCode: String,
    },
    reference: String,
    notes: String,
    processedAt: Date,
  },
  {
    timestamps: true,
  }
);

// Create models if they don't exist
const Commission = mongoose.models.Commission || mongoose.model('Commission', commissionSchema);
const StaffCommission = mongoose.models.StaffCommission || mongoose.model('StaffCommission', staffCommissionSchema);
const Payout = mongoose.models.Payout || mongoose.model('Payout', payoutSchema);

export { Commission, StaffCommission, Payout };

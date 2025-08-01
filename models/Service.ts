import mongoose, { Document, Schema } from 'mongoose';

export interface IService extends Document {
  _id: string;
  businessId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  duration: number; // in minutes
  price: number;
  category: string;
  isActive: boolean;
  staffIds: mongoose.Types.ObjectId[];
  image?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema = new Schema<IService>({
  businessId: {
    type: Schema.Types.ObjectId,
    ref: 'Business',
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
  },
  duration: {
    type: Number,
    required: true,
    min: 15,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  category: {
    type: String,
    required: true,
    default: 'Hair Services',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  staffIds: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  image: {
    type: String,
  },
}, {
  timestamps: true,
});

ServiceSchema.index({ businessId: 1 });
ServiceSchema.index({ businessId: 1, isActive: 1 });

export default mongoose.models.Service || mongoose.model<IService>('Service', ServiceSchema);

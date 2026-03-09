import mongoose from 'mongoose';
import type { Role } from '../types/role';

export interface IUser extends mongoose.Document {
  name: string;
  email: string;
  password: string;
  role: Role;
  isActive: boolean;
  lastLogin?: Date;
  refreshToken?: string;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    role: {
      type: String,
      enum: ['admin', 'manager', 'operator', 'viewer'],
      default: 'operator',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
    refreshToken: {
      type: String,
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Indexes for performance
userSchema.index({ role: 1 });

export default mongoose.model<IUser>('User', userSchema);

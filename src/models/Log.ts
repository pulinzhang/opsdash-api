import mongoose from 'mongoose';

export interface ILog extends mongoose.Document {
  message: string;
  level: 'info' | 'warning' | 'error' | 'critical';
  shift?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  context?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const logSchema = new mongoose.Schema<ILog>(
  {
    message: { type: String, required: true },
    level: {
      type: String,
      enum: ['info', 'warning', 'error', 'critical'],
      default: 'info',
    },
    shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    context: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

export default mongoose.model<ILog>('Log', logSchema);

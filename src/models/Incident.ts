import mongoose from 'mongoose';

export interface IIncident extends mongoose.Document {
  title: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'mitigated' | 'resolved' | 'closed';
  shift?: mongoose.Types.ObjectId;
  reportedBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  occurredAt: Date;
  resolvedAt?: Date;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const incidentSchema = new mongoose.Schema<IIncident>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'mitigated', 'resolved', 'closed'],
      default: 'open',
    },
    shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    occurredAt: { type: Date, required: true },
    resolvedAt: { type: Date },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

export default mongoose.model<IIncident>('Incident', incidentSchema);

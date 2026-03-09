import mongoose from 'mongoose';

export type ReportStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected';

export interface IReport extends mongoose.Document {
  title: string;
  type: string;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  periodStart?: Date;
  periodEnd?: Date;
  data?: Record<string, unknown>;
  status: ReportStatus;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  rejectedBy?: mongoose.Types.ObjectId;
  rejectedAt?: Date;
  rejectionReason?: string;
  pdfPath?: string;
  emailRecipients?: string[];
  emailSentAt?: Date;
  workflowHistory?: Array<{
    status: ReportStatus;
    changedBy: mongoose.Types.ObjectId;
    changedAt: Date;
    comment?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new mongoose.Schema<IReport>(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    periodStart: { type: Date },
    periodEnd: { type: Date },
    data: { type: mongoose.Schema.Types.Mixed },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'],
      default: 'draft',
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
    pdfPath: { type: String },
    emailRecipients: [{ type: String }],
    emailSentAt: { type: Date },
    workflowHistory: [
      {
        status: {
          type: String,
          enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'],
        },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
        comment: { type: String },
      },
    ],
  },
  { timestamps: true }
);

// Indexes for performance
reportSchema.index({ createdBy: 1 });
reportSchema.index({ status: 1 });
reportSchema.index({ createdAt: -1 });

export default mongoose.model<IReport>('Report', reportSchema);

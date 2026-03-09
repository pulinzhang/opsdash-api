import mongoose from 'mongoose';

export interface IHandoverLog extends mongoose.Document {
  shift: mongoose.Types.ObjectId;
  fromUser?: mongoose.Types.ObjectId;
  toUser?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  summary: string;
  items: string[];
  createdAt: Date;
  updatedAt: Date;
}

const handoverLogSchema = new mongoose.Schema<IHandoverLog>(
  {
    shift: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shift',
      required: true,
    },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    summary: { type: String, required: true },
    items: [{ type: String }],
  },
  { timestamps: true }
);

export default mongoose.model<IHandoverLog>('HandoverLog', handoverLogSchema);

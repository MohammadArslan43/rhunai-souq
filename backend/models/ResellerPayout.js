import mongoose from 'mongoose';

const resellerPayoutSchema = new mongoose.Schema(
  {
    resellerUserId: { type: String, required: true, index: true },
    resellerId: { type: String, required: true },
    payoutNumber: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 1 },
    payoutMethod: {
      type: String,
      enum: ['UPI', 'Bank Transfer'],
      default: 'UPI',
    },
    destination: { type: String, default: '', trim: true },
    upiId: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['Requested', 'Processing', 'Paid'],
      default: 'Requested',
    },
  },
  { timestamps: true }
);

resellerPayoutSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    resellerUserId: this.resellerUserId,
    resellerId: this.resellerId,
    payoutNumber: this.payoutNumber,
    amount: this.amount,
    payoutMethod: this.payoutMethod || 'UPI',
    destination: this.destination || this.upiId || '',
    upiId: this.upiId || '',
    status: this.status,
    createdAt: this.createdAt,
  };
};

export const ResellerPayout =
  mongoose.models.ResellerPayout ||
  mongoose.model('ResellerPayout', resellerPayoutSchema);

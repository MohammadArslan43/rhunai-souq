import mongoose from 'mongoose';

const resellerSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    city: { type: String, default: '', trim: true, maxlength: 60 },
    upiId: { type: String, default: '', trim: true, maxlength: 80 },
    bankAccountName: { type: String, default: '', trim: true, maxlength: 80 },
    bankAccountNumber: { type: String, default: '', trim: true, maxlength: 30 },
    ifscCode: { type: String, default: '', trim: true, uppercase: true, maxlength: 20 },
    referralCode: { type: String, required: true, unique: true, uppercase: true },
    status: {
      type: String,
      enum: ['Active', 'Paused'],
      default: 'Active',
    },
    defaultMarginPercent: { type: Number, default: 20, min: 0, max: 200 },
    totalOrders: { type: Number, default: 0 },
    cancelledOrders: { type: Number, default: 0 },
    totalRevenue: { type: Number, default: 0 },
    totalProfit: { type: Number, default: 0 },
    upcomingMargin: { type: Number, default: 0 },
    returnLockedMargin: { type: Number, default: 0 },
    pendingPayout: { type: Number, default: 0 },
    paidOutAmount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

resellerSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    userId: this.userId,
    businessName: this.businessName,
    phone: this.phone,
    city: this.city || '',
    upiId: this.upiId || '',
    bankAccountName: this.bankAccountName || '',
    bankAccountNumber: this.bankAccountNumber || '',
    ifscCode: this.ifscCode || '',
    referralCode: this.referralCode,
    status: this.status,
    defaultMarginPercent: this.defaultMarginPercent ?? 20,
    totalOrders: this.totalOrders ?? 0,
    cancelledOrders: this.cancelledOrders ?? 0,
    totalRevenue: this.totalRevenue ?? 0,
    totalProfit: this.totalProfit ?? 0,
    upcomingMargin: this.upcomingMargin ?? 0,
    returnLockedMargin: this.returnLockedMargin ?? 0,
    pendingPayout: this.pendingPayout ?? 0,
    paidOutAmount: this.paidOutAmount ?? 0,
    createdAt: this.createdAt,
  };
};

export const Reseller =
  mongoose.models.Reseller || mongoose.model('Reseller', resellerSchema);

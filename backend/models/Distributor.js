import mongoose from 'mongoose';

const distributorSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true, trim: true, maxlength: 100 },
    contactPerson: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    city: { type: String, default: '', trim: true, maxlength: 60 },
    state: { type: String, default: '', trim: true, maxlength: 60 },
    territory: { type: String, default: '', trim: true, maxlength: 80 },
    gstNumber: { type: String, default: '', trim: true, uppercase: true, maxlength: 20 },
    distributorCode: { type: String, required: true, unique: true, uppercase: true },
    discountPercent: { type: Number, default: 30, min: 0, max: 70 },
    minOrderAmount: { type: Number, default: 5000 },
    status: {
      type: String,
      enum: ['Active', 'Paused'],
      default: 'Active',
    },
    totalOrders: { type: Number, default: 0 },
    totalOrderValue: { type: Number, default: 0 },
    totalRetailValue: { type: Number, default: 0 },
    totalEstimatedMargin: { type: Number, default: 0 },
  },
  { timestamps: true }
);

distributorSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    userId: this.userId,
    companyName: this.companyName,
    contactPerson: this.contactPerson,
    phone: this.phone,
    city: this.city || '',
    state: this.state || '',
    territory: this.territory || '',
    gstNumber: this.gstNumber || '',
    distributorCode: this.distributorCode,
    discountPercent: this.discountPercent ?? 30,
    minOrderAmount: this.minOrderAmount ?? 5000,
    status: this.status,
    totalOrders: this.totalOrders ?? 0,
    totalOrderValue: this.totalOrderValue ?? 0,
    totalRetailValue: this.totalRetailValue ?? 0,
    totalEstimatedMargin: this.totalEstimatedMargin ?? 0,
    createdAt: this.createdAt,
  };
};

export const Distributor =
  mongoose.models.Distributor ||
  mongoose.model('Distributor', distributorSchema);

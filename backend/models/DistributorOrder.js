import mongoose from 'mongoose';

const distributorOrderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    title: { type: String, required: true },
    retailPrice: { type: Number, required: true },
    distributorPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const distributorOrderSchema = new mongoose.Schema(
  {
    distributorUserId: { type: String, required: true, index: true },
    distributorId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    deliveryAddress: { type: String, required: true, trim: true },
    items: { type: [distributorOrderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    shipping: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    estimatedRetailValue: { type: Number, required: true },
    estimatedMargin: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['Bank Transfer / NEFT', 'UPI Business', 'Credit / Invoice'],
      default: 'Bank Transfer / NEFT',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Verified'],
      default: 'Pending',
    },
    status: {
      type: String,
      enum: ['Confirmed', 'Dispatched', 'In Transit', 'Delivered'],
      default: 'Confirmed',
    },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

distributorOrderSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    distributorUserId: this.distributorUserId,
    distributorId: this.distributorId,
    orderNumber: this.orderNumber,
    deliveryAddress: this.deliveryAddress,
    items: this.items,
    subtotal: this.subtotal,
    shipping: this.shipping ?? 0,
    totalAmount: this.totalAmount,
    estimatedRetailValue: this.estimatedRetailValue,
    estimatedMargin: this.estimatedMargin,
    paymentMethod: this.paymentMethod,
    paymentStatus: this.paymentStatus,
    status: this.status,
    notes: this.notes || '',
    createdAt: this.createdAt,
  };
};

export const DistributorOrder =
  mongoose.models.DistributorOrder ||
  mongoose.model('DistributorOrder', distributorOrderSchema);

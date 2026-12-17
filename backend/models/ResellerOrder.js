import mongoose from 'mongoose';

const resellerOrderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    title: { type: String, required: true },
    basePrice: { type: Number, required: true },
    sellingPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineProfit: { type: Number, required: true },
  },
  { _id: false }
);

const resellerOrderSchema = new mongoose.Schema(
  {
    resellerUserId: { type: String, required: true, index: true },
    resellerId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    senderName: { type: String, default: '', trim: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    shippingAddress: { type: String, required: true, trim: true },
    items: { type: [resellerOrderItemSchema], required: true },
    baseTotal: { type: Number, required: true },
    shipping: { type: Number, default: 0 },
    customerTotal: { type: Number, required: true },
    profitAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['Cash on Delivery (Customer)', 'Online Prepaid'],
      default: 'Cash on Delivery (Customer)',
    },
    payoutStatus: {
      type: String,
      enum: [
        'Upcoming',
        'In Return Window',
        'Eligible',
        'Settled',
        'Forfeited',
        'Pending',
      ],
      default: 'Upcoming',
    },
    status: {
      type: String,
      enum: [
        'Confirmed',
        'Packed',
        'Shipped',
        'Delivered',
        'Cancelled',
        'Returned',
      ],
      default: 'Confirmed',
    },
    deliveredAt: { type: Date, default: null },
    returnWindowEndsAt: { type: Date, default: null },
    marginReleasedAt: { type: Date, default: null },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

resellerOrderSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    resellerUserId: this.resellerUserId,
    resellerId: this.resellerId,
    orderNumber: this.orderNumber,
    senderName: this.senderName || '',
    customerName: this.customerName,
    customerPhone: this.customerPhone,
    shippingAddress: this.shippingAddress,
    items: this.items,
    baseTotal: this.baseTotal,
    shipping: this.shipping ?? 0,
    customerTotal: this.customerTotal,
    profitAmount: this.profitAmount,
    paymentMethod: this.paymentMethod,
    payoutStatus: this.payoutStatus,
    status: this.status,
    deliveredAt: this.deliveredAt || null,
    returnWindowEndsAt: this.returnWindowEndsAt || null,
    marginReleasedAt: this.marginReleasedAt || null,
    notes: this.notes || '',
    createdAt: this.createdAt,
  };
};

export const ResellerOrder =
  mongoose.models.ResellerOrder ||
  mongoose.model('ResellerOrder', resellerOrderSchema);

import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    title: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    items: { type: [orderItemSchema], required: true },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Confirmed', 'Packed', 'Shipped', 'Delivered'],
      default: 'Confirmed',
    },
    paymentMethod: { type: String, default: 'Cash on Delivery' },
    paymentStatus: { type: String, default: 'Pending (COD)' },
    gokwikCheckoutId: { type: String, default: null },
    gokwikPaymentId: { type: String, default: null },
    shopifyOrderId: { type: String, default: null },
    shopifyOrderNumber: { type: String, default: null },
    shippingAddress: { type: String, default: 'Standard Delivery' },
    rating: { type: Number, min: 1, max: 5, default: null },
    review: { type: String, default: '', trim: true },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    orderNumber: this.orderNumber,
    items: this.items,
    totalAmount: this.totalAmount,
    status: this.status,
    paymentMethod: this.paymentMethod || 'Cash on Delivery',
    paymentStatus: this.paymentStatus || 'Pending (COD)',
    gokwikCheckoutId: this.gokwikCheckoutId || null,
    gokwikPaymentId: this.gokwikPaymentId || null,
    shopifyOrderId: this.shopifyOrderId || null,
    shopifyOrderNumber: this.shopifyOrderNumber || null,
    shippingAddress: this.shippingAddress,
    rating: this.rating ?? null,
    review: this.review || '',
    reviewedAt: this.reviewedAt || null,
    createdAt: this.createdAt,
  };
};

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

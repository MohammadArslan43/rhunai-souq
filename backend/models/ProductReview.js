import mongoose from 'mongoose';

const productReviewSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, default: 'Verified Buyer', trim: true },
    orderId: { type: String, required: true, index: true },
    productId: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

productReviewSchema.index({ orderId: 1, productId: 1 }, { unique: true });

productReviewSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    userId: this.userId,
    userName: this.userName || 'Verified Buyer',
    orderId: this.orderId,
    productId: this.productId,
    rating: this.rating,
    comment: this.comment || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const ProductReview =
  mongoose.models.ProductReview ||
  mongoose.model('ProductReview', productReviewSchema);

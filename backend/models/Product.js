import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    category: { type: String, required: true, index: true },
    price: { type: Number, required: true },
    originalPrice: { type: Number, default: 0 },
    rating: { type: Number, default: 4.8 },
    reviewCount: { type: Number, default: 0 },
    badge: { type: String, default: '' },
    freeGift: { type: String, default: null },
    accentBg: { type: String, default: '#F4F7F2' },
    icon: { type: String, default: 'sparkles-outline' },
    includes: { type: [String], default: [] },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: null },
    images: { type: [String], default: [] },
    shopifyProductId: { type: String, default: null },
    shopifyVariantId: { type: String, default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this.id,
    title: this.title,
    subtitle: this.subtitle,
    category: this.category,
    price: this.price,
    originalPrice: this.originalPrice,
    rating: this.rating,
    reviewCount: this.reviewCount ?? 0,
    badge: this.badge,
    freeGift: this.freeGift ?? null,
    accentBg: this.accentBg,
    icon: this.icon,
    includes: Array.isArray(this.includes) ? this.includes : [],
    description: this.description,
    imageUrl: this.imageUrl ?? null,
    images: Array.isArray(this.images) && this.images.length > 0
      ? this.images.slice(0, 5)
      : this.imageUrl
        ? [this.imageUrl]
        : [],
    shopifyProductId: this.shopifyProductId ?? null,
    shopifyVariantId: this.shopifyVariantId ?? null,
  };
};

export const Product =
  mongoose.models.Product || mongoose.model('Product', productSchema);

import { ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '@/services/api';

export interface Product {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount?: number;
  badge: string;
  freeGift: string | null;
  accentBg: string;
  icon: keyof typeof Ionicons.glyphMap;
  image?: string | ImageSourcePropType;
  imageUrl?: string | null;
  images?: string[];
  includes: string[];
  description: string;
}

export const PRODUCT_CATEGORIES = [
  'All',
  'Talbina Flavours',
  'Combos',
  'Hair Care',
  'Skincare',
  'Sunnah Essentials',
] as const;

// Bundled static product images keyed by backend product ID
export const PRODUCT_IMAGE_MAP: Partial<Record<string, ImageSourcePropType>> = {
  'talbina-kesar-pista': require('../../../assets/images/products/talbina-kesar-pista.jpg'),
  'talbina-chocolate': require('../../../assets/images/products/talbina-chocolate.jpg'),
  'talbina-milk-mawa': require('../../../assets/images/products/talbina-milk-mawa.jpg'),
  'talbina-strawberry': require('../../../assets/images/products/talbina-strawberry.jpg'),
  'ruhani-hair-care-combo': require('../../../assets/images/products/ruhani-hair-care-combo.jpg'),
  'ruhani-neem-comb': require('../../../assets/images/products/ruhani-neem-comb.jpg'),
  'ruhani-talbina-combo': require('../../../assets/images/products/ruhani-talbina-combo.jpg'),
  'ruhani-hair-oil': require('../../../assets/images/products/ruhani-hair-oil.jpg'),
  'ruhani-golden-shampoo': require('../../../assets/images/products/ruhani-golden-shampoo.jpg'),
  'ruhani-golden-soap': require('../../../assets/images/products/ruhani-golden-soap.jpg'),
  'sunnahs-black-seeds-kalonji': require('../../../assets/images/products/sunnahs-black-seeds-kalonji.jpg'),
};

export function attachLocalImage(product: Product): Product {
  const localAsset = PRODUCT_IMAGE_MAP[product.id];
  if (localAsset) {
    return { ...product, image: localAsset };
  }
  if (product.imageUrl) {
    return { ...product, image: product.imageUrl };
  }
  return product;
}

export async function fetchProducts(params?: {
  q?: string;
  category?: string;
}): Promise<Product[]> {
  const queryParts: string[] = [];
  if (params?.q?.trim()) {
    queryParts.push(`q=${encodeURIComponent(params.q.trim())}`);
  }
  if (params?.category && params.category !== 'All') {
    queryParts.push(`category=${encodeURIComponent(params.category)}`);
  }
  const suffix = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';

  const res = await apiRequest<{ products: Product[] }>(`/api/products${suffix}`);
  if (res.ok && Array.isArray(res.data?.products)) {
    return res.data.products.map(attachLocalImage);
  }

  return [];
}

export interface ProductReview {
  id: string;
  userId: string;
  userName: string;
  orderId: string;
  productId: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt?: string;
}

export async function fetchProductReviews(productId: string): Promise<{
  reviews: ProductReview[];
  reviewCount: number;
  averageRating: number | null;
}> {
  const res = await apiRequest<{
    reviews: ProductReview[];
    reviewCount: number;
    averageRating: number | null;
  }>(`/api/products/${productId}/reviews`);

  if (res.ok && Array.isArray(res.data?.reviews)) {
    return {
      reviews: res.data.reviews,
      reviewCount: res.data.reviewCount ?? res.data.reviews.length,
      averageRating: res.data.averageRating ?? null,
    };
  }
  return { reviews: [], reviewCount: 0, averageRating: null };
}

export async function fetchProductById(id: string): Promise<Product | null> {
  const res = await apiRequest<{ product: Product }>(`/api/products/${id}`);
  if (res.ok && res.data?.product) {
    return attachLocalImage(res.data.product);
  }
  return null;
}

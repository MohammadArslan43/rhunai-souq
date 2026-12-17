import { apiRequest } from '@/services/api';
import { CartItem } from '@/store/CartContext';

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  items: OrderItem[];
  totalAmount: number;
  status: string;
  paymentMethod?: string;
  paymentStatus?: string;
  gokwikCheckoutId?: string | null;
  gokwikPaymentId?: string | null;
  shippingAddress: string;
  rating?: number | null;
  review?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export async function placeOrder(params: {
  items: CartItem[];
  shippingAddress: string;
  paymentMethod?: string;
  paymentStatus?: string;
}): Promise<{ ok: boolean; order?: OrderRecord; error?: string }> {
  const payloadItems = params.items.map((item) => ({
    productId: item.product.id,
    title: item.product.title,
    price: item.product.price,
    quantity: item.quantity,
  }));

  const res = await apiRequest<{ order: OrderRecord }>('/api/orders', {
    method: 'POST',
    body: {
      items: payloadItems,
      shippingAddress: params.shippingAddress,
      paymentMethod: params.paymentMethod,
      paymentStatus: params.paymentStatus,
    },
  });

  if (!res.ok || !res.data?.order) {
    return { ok: false, error: res.error || 'Could not place order.' };
  }
  return { ok: true, order: res.data.order };
}

export async function fetchOrders(): Promise<OrderRecord[]> {
  const res = await apiRequest<{ orders: OrderRecord[] }>('/api/orders');
  return res.ok && Array.isArray(res.data?.orders) ? res.data.orders : [];
}

export async function fetchOrderById(id: string): Promise<OrderRecord | null> {
  const res = await apiRequest<{ order: OrderRecord }>(`/api/orders/${id}`);
  return res.ok && res.data?.order ? res.data.order : null;
}

export async function submitOrderReview(
  orderId: string,
  params: { rating: number; review: string }
): Promise<{ ok: boolean; order?: OrderRecord; error?: string }> {
  const res = await apiRequest<{ order: OrderRecord }>(
    `/api/orders/${orderId}/review`,
    {
      method: 'POST',
      body: {
        rating: params.rating,
        review: params.review.trim(),
      },
    }
  );

  if (!res.ok || !res.data?.order) {
    return { ok: false, error: res.error || 'Could not save rating & review.' };
  }
  return { ok: true, order: res.data.order };
}

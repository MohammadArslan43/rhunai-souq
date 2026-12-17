import { OrderRecord } from '@/features/orders/orderService';
import { apiRequest } from '@/services/api';
import { CartItem } from '@/store/CartContext';

export interface PaymentGatewayConfig {
  provider: 'gokwik';
  configured: boolean;
  mode: 'live' | 'test';
  merchantId: string | null;
}

export interface GoKwikSession {
  provider: 'gokwik';
  mode: 'live' | 'test';
  merchantId: string;
  checkoutId: string;
  checkoutUrl: string | null;
  amountPaise: number;
  amountRupees: number;
  currency: string;
}

export async function fetchPaymentGatewayConfig(): Promise<PaymentGatewayConfig> {
  const res = await apiRequest<{
    provider: 'gokwik';
    configured: boolean;
    mode?: 'live' | 'test';
    merchantId: string | null;
  }>('/api/payments/config');

  if (res.ok && res.data) {
    return {
      provider: 'gokwik',
      configured: Boolean(res.data.configured),
      mode: res.data.mode || (res.data.configured ? 'live' : 'test'),
      merchantId: res.data.merchantId || null,
    };
  }

  return { provider: 'gokwik', configured: false, mode: 'test', merchantId: null };
}

export async function createGoKwikOrder(items: CartItem[]): Promise<{
  ok: boolean;
  session?: GoKwikSession;
  error?: string;
}> {
  const payloadItems = items.map((item) => ({
    productId: item.product.id,
    title: item.product.title,
    price: item.product.price,
    quantity: item.quantity,
  }));

  const res = await apiRequest<GoKwikSession>('/api/payments/create-order', {
    method: 'POST',
    body: { items: payloadItems },
  });

  if (!res.ok || !res.data?.checkoutId || !res.data?.merchantId) {
    return {
      ok: false,
      error: res.error || 'Could not initialize GoKwik checkout.',
    };
  }

  return {
    ok: true,
    session: {
      provider: 'gokwik',
      mode: res.data.mode || 'test',
      merchantId: res.data.merchantId,
      checkoutId: res.data.checkoutId,
      checkoutUrl: res.data.checkoutUrl || null,
      amountPaise: res.data.amountPaise,
      amountRupees: res.data.amountRupees,
      currency: res.data.currency || 'INR',
    },
  };
}

export async function verifyGoKwikPaymentAndCreateOrder(params: {
  checkoutId: string;
  gokwikPaymentId: string;
  signature: string;
  items: CartItem[];
  shippingAddress: string;
  paymentMethodLabel: string;
}): Promise<{ ok: boolean; order?: OrderRecord; error?: string }> {
  const payloadItems = params.items.map((item) => ({
    productId: item.product.id,
    title: item.product.title,
    price: item.product.price,
    quantity: item.quantity,
  }));

  const res = await apiRequest<{ order: OrderRecord }>(
    '/api/payments/verify-and-create-order',
    {
      method: 'POST',
      body: {
        checkoutId: params.checkoutId,
        gokwikPaymentId: params.gokwikPaymentId,
        signature: params.signature,
        items: payloadItems,
        shippingAddress: params.shippingAddress,
        paymentMethodLabel: params.paymentMethodLabel,
      },
    }
  );

  if (!res.ok || !res.data?.order) {
    return {
      ok: false,
      error: res.error || 'GoKwik payment verification failed.',
    };
  }
  return { ok: true, order: res.data.order };
}

import { attachLocalImage, Product } from '@/features/products/productService';
import { apiRequest } from '@/services/api';

export interface ResellerProfile {
  id: string;
  userId: string;
  businessName: string;
  phone: string;
  city: string;
  upiId: string;
  bankAccountName: string;
  bankAccountNumber: string;
  ifscCode: string;
  referralCode: string;
  status: 'Active' | 'Paused';
  defaultMarginPercent: number;
  totalOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  totalProfit: number;
  upcomingMargin: number;
  returnLockedMargin: number;
  pendingPayout: number;
  paidOutAmount: number;
  createdAt: string;
}

export interface ResellerCatalogItem extends Product {
  wholesalePrice: number;
  suggestedPrice: number;
  suggestedProfit: number;
}

export interface ResellerOrderItem {
  productId: string;
  title: string;
  basePrice: number;
  sellingPrice: number;
  quantity: number;
  lineProfit: number;
}

export type ResellerOrderStatus =
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type ResellerMarginStatus =
  | 'Upcoming'
  | 'In Return Window'
  | 'Eligible'
  | 'Settled'
  | 'Forfeited'
  | 'Pending';

export interface ResellerOrder {
  id: string;
  resellerUserId: string;
  resellerId: string;
  orderNumber: string;
  senderName?: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  items: ResellerOrderItem[];
  baseTotal: number;
  shipping: number;
  customerTotal: number;
  profitAmount: number;
  paymentMethod: 'Cash on Delivery (Customer)' | 'Online Prepaid';
  payoutStatus: ResellerMarginStatus;
  status: ResellerOrderStatus;
  deliveredAt?: string | null;
  returnWindowEndsAt?: string | null;
  marginReleasedAt?: string | null;
  notes?: string;
  createdAt: string;
}

export interface ResellerPayout {
  id: string;
  payoutNumber: string;
  amount: number;
  payoutMethod: 'UPI' | 'Bank Transfer';
  destination: string;
  upiId: string;
  status: 'Requested' | 'Processing' | 'Paid';
  createdAt: string;
}

export interface ResellerDashboardData {
  registered: boolean;
  returnWindowDays?: number;
  reseller: ResellerProfile | null;
  catalog: ResellerCatalogItem[];
  orders: ResellerOrder[];
  payouts: ResellerPayout[];
}

export async function fetchResellerDashboard(): Promise<{
  ok: boolean;
  data?: ResellerDashboardData;
  error?: string;
}> {
  const res = await apiRequest<ResellerDashboardData>('/api/reseller/dashboard');
  if (!res.ok || !res.data) {
    return { ok: false, error: res.error || 'Could not load reseller panel.' };
  }

  return {
    ok: true,
    data: {
      ...res.data,
      catalog: (res.data.catalog || []).map((item) => ({
        ...attachLocalImage(item),
        wholesalePrice: item.wholesalePrice,
        suggestedPrice: item.suggestedPrice,
        suggestedProfit: item.suggestedProfit,
      })),
    },
  };
}

export async function saveResellerProfile(params: {
  businessName: string;
  phone: string;
  city: string;
  upiId: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  defaultMarginPercent: number;
}): Promise<{ ok: boolean; reseller?: ResellerProfile; error?: string }> {
  const res = await apiRequest<{ reseller: ResellerProfile }>(
    '/api/reseller/register',
    {
      method: 'POST',
      body: params,
    }
  );
  if (!res.ok || !res.data?.reseller) {
    return { ok: false, error: res.error || 'Could not save reseller profile.' };
  }
  return { ok: true, reseller: res.data.reseller };
}

export async function saveResellerBankDetails(params: {
  upiId: string;
  bankAccountName: string;
  bankAccountNumber: string;
  ifscCode: string;
}): Promise<{ ok: boolean; reseller?: ResellerProfile; error?: string }> {
  const res = await apiRequest<{ reseller: ResellerProfile }>(
    '/api/reseller/bank-details',
    {
      method: 'POST',
      body: params,
    }
  );
  if (!res.ok || !res.data?.reseller) {
    return { ok: false, error: res.error || 'Could not save bank/UPI details.' };
  }
  return { ok: true, reseller: res.data.reseller };
}

export async function createResellerCustomerOrder(params: {
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  senderName?: string;
  paymentMethod: 'Cash on Delivery (Customer)' | 'Online Prepaid';
  notes?: string;
  items: { productId: string; quantity: number; sellingPrice: number }[];
}): Promise<{
  ok: boolean;
  order?: ResellerOrder;
  reseller?: ResellerProfile;
  error?: string;
}> {
  const res = await apiRequest<{ order: ResellerOrder; reseller: ResellerProfile }>(
    '/api/reseller/orders',
    {
      method: 'POST',
      body: params,
    }
  );
  if (!res.ok || !res.data?.order) {
    return { ok: false, error: res.error || 'Could not place reseller order.' };
  }
  return {
    ok: true,
    order: res.data.order,
    reseller: res.data.reseller,
  };
}

export async function advanceResellerOrderStatus(
  orderId: string,
  status: ResellerOrderStatus
): Promise<{
  ok: boolean;
  order?: ResellerOrder;
  reseller?: ResellerProfile | null;
  error?: string;
}> {
  const res = await apiRequest<{
    order: ResellerOrder;
    reseller?: ResellerProfile | null;
  }>(`/api/reseller/orders/${orderId}/status`, {
    method: 'PATCH',
    body: { status },
  });
  if (!res.ok || !res.data?.order) {
    return { ok: false, error: res.error || 'Could not update order status.' };
  }
  return {
    ok: true,
    order: res.data.order,
    reseller: res.data.reseller,
  };
}

export async function releaseResellerOrderMargin(orderId: string): Promise<{
  ok: boolean;
  order?: ResellerOrder;
  reseller?: ResellerProfile | null;
  error?: string;
}> {
  const res = await apiRequest<{
    order: ResellerOrder;
    reseller?: ResellerProfile | null;
  }>(`/api/reseller/orders/${orderId}/release-margin`, {
    method: 'POST',
  });
  if (!res.ok || !res.data?.order) {
    return { ok: false, error: res.error || 'Could not unlock margin.' };
  }
  return {
    ok: true,
    order: res.data.order,
    reseller: res.data.reseller,
  };
}

export async function requestResellerPayout(params: {
  payoutMethod: 'UPI' | 'Bank Transfer';
  upiId?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  amount: number;
}): Promise<{
  ok: boolean;
  payout?: ResellerPayout;
  reseller?: ResellerProfile;
  error?: string;
}> {
  const res = await apiRequest<{ payout: ResellerPayout; reseller: ResellerProfile }>(
    '/api/reseller/payouts',
    {
      method: 'POST',
      body: params,
    }
  );
  if (!res.ok || !res.data?.payout) {
    return { ok: false, error: res.error || 'Could not request payout.' };
  }
  return {
    ok: true,
    payout: res.data.payout,
    reseller: res.data.reseller,
  };
}

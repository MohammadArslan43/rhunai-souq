import { attachLocalImage, Product } from '@/features/products/productService';
import { apiRequest } from '@/services/api';

export interface DistributorProfile {
  id: string;
  userId: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  city: string;
  state: string;
  territory: string;
  gstNumber: string;
  distributorCode: string;
  discountPercent: number;
  minOrderAmount: number;
  status: 'Active' | 'Paused';
  totalOrders: number;
  totalOrderValue: number;
  totalRetailValue: number;
  totalEstimatedMargin: number;
  createdAt: string;
}

export interface DistributorCatalogItem extends Product {
  distributorPrice: number;
  retailPrice: number;
  marginPerUnit: number;
}

export interface DistributorOrderItem {
  productId: string;
  title: string;
  retailPrice: number;
  distributorPrice: number;
  quantity: number;
  lineTotal: number;
}

export type DistributorOrderStatus =
  | 'Confirmed'
  | 'Dispatched'
  | 'In Transit'
  | 'Delivered';

export interface DistributorOrder {
  id: string;
  distributorUserId: string;
  distributorId: string;
  orderNumber: string;
  deliveryAddress: string;
  items: DistributorOrderItem[];
  subtotal: number;
  shipping: number;
  totalAmount: number;
  estimatedRetailValue: number;
  estimatedMargin: number;
  paymentMethod: 'Bank Transfer / NEFT' | 'UPI Business' | 'Credit / Invoice';
  paymentStatus: 'Pending' | 'Verified';
  status: DistributorOrderStatus;
  notes?: string;
  createdAt: string;
}

export interface DistributorDashboardData {
  registered: boolean;
  minOrderAmount: number;
  distributor: DistributorProfile | null;
  catalog: DistributorCatalogItem[];
  orders: DistributorOrder[];
}

export async function fetchDistributorDashboard(): Promise<{
  ok: boolean;
  data?: DistributorDashboardData;
  error?: string;
}> {
  const res = await apiRequest<DistributorDashboardData>(
    '/api/distributor/dashboard'
  );
  if (!res.ok || !res.data) {
    return {
      ok: false,
      error: res.error || 'Could not load distributor panel.',
    };
  }

  return {
    ok: true,
    data: {
      ...res.data,
      minOrderAmount: res.data.minOrderAmount ?? 5000,
      catalog: (res.data.catalog || []).map((item) => ({
        ...attachLocalImage(item),
        distributorPrice: item.distributorPrice,
        retailPrice: item.retailPrice,
        marginPerUnit: item.marginPerUnit,
      })),
    },
  };
}

export async function saveDistributorProfile(params: {
  companyName: string;
  contactPerson: string;
  phone: string;
  city: string;
  state: string;
  territory: string;
  gstNumber: string;
}): Promise<{ ok: boolean; distributor?: DistributorProfile; error?: string }> {
  const res = await apiRequest<{ distributor: DistributorProfile }>(
    '/api/distributor/register',
    {
      method: 'POST',
      body: params,
    }
  );
  if (!res.ok || !res.data?.distributor) {
    return {
      ok: false,
      error: res.error || 'Could not save distributor profile.',
    };
  }
  return { ok: true, distributor: res.data.distributor };
}

export async function createDistributorBulkOrder(params: {
  deliveryAddress: string;
  paymentMethod: 'Bank Transfer / NEFT' | 'UPI Business' | 'Credit / Invoice';
  notes?: string;
  items: { productId: string; quantity: number }[];
}): Promise<{
  ok: boolean;
  order?: DistributorOrder;
  distributor?: DistributorProfile;
  error?: string;
}> {
  const res = await apiRequest<{
    order: DistributorOrder;
    distributor: DistributorProfile;
  }>('/api/distributor/orders', {
    method: 'POST',
    body: params,
  });
  if (!res.ok || !res.data?.order) {
    return {
      ok: false,
      error: res.error || 'Could not place distributor order.',
    };
  }
  return {
    ok: true,
    order: res.data.order,
    distributor: res.data.distributor,
  };
}

export async function advanceDistributorOrderStatus(
  orderId: string,
  status: DistributorOrderStatus
): Promise<{ ok: boolean; order?: DistributorOrder; error?: string }> {
  const res = await apiRequest<{ order: DistributorOrder }>(
    `/api/distributor/orders/${orderId}/status`,
    {
      method: 'PATCH',
      body: { status },
    }
  );
  if (!res.ok || !res.data?.order) {
    return {
      ok: false,
      error: res.error || 'Could not update distributor order status.',
    };
  }
  return { ok: true, order: res.data.order };
}

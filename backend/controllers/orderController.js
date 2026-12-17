import {
  attachShopifyOrderIds,
  createOrderRecord,
  findOrderById,
  findOrdersByUser,
  findUserContactById,
  saveOrderReviewRecord,
} from '../repositories/userRepository.js';
import {
  isShopifyConfigured,
  pushOrderToShopify,
} from '../services/shopifyService.js';
import { getCatalogMap } from './productController.js';

export async function syncOrderWithShopifyIfConfigured(
  userId,
  order,
  isPaid = false
) {
  if (!isShopifyConfigured() || !order?.id) return order;
  try {
    const [customer, catalogMap] = await Promise.all([
      findUserContactById(userId),
      getCatalogMap(),
    ]);
    const pushed = await pushOrderToShopify({
      order,
      customer,
      catalogMap,
      isPaid,
    });
    if (pushed.ok && pushed.shopifyOrderId) {
      const updated = await attachShopifyOrderIds(userId, order.id, {
        shopifyOrderId: pushed.shopifyOrderId,
        shopifyOrderNumber: pushed.shopifyOrderNumber,
      });
      return updated || order;
    }
  } catch (err) {
    console.error(
      'Shopify order sync warning:',
      err instanceof Error ? err.message : err
    );
  }
  return order;
}

export async function sanitizeAndPriceItems(rawItems) {
  const items = Array.isArray(rawItems) ? rawItems : [];
  if (items.length === 0) return { sanitized: [], subtotal: 0, shipping: 0, totalAmount: 0 };

  const catalogMap = await getCatalogMap();
  const sanitized = items.map((item) => {
    const productId = String(item.productId);
    const catalogProduct = catalogMap.get(productId);
    return {
      productId,
      title: catalogProduct ? catalogProduct.title : String(item.title),
      price: catalogProduct ? Number(catalogProduct.price) : Number(item.price) || 0,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    };
  });

  const subtotal = sanitized.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const shipping = subtotal >= 499 || subtotal === 0 ? 0 : 60;
  const totalAmount = subtotal + shipping;
  return { sanitized, subtotal, shipping, totalAmount };
}

export async function createOrder(req, res) {
  try {
    const shippingAddress = String(
      req.body?.shippingAddress || 'Standard Delivery'
    ).trim();
    const paymentMethod = String(
      req.body?.paymentMethod || 'Cash on Delivery'
    ).trim();
    const paymentStatus = String(
      req.body?.paymentStatus ||
        (paymentMethod.toLowerCase().includes('cash') ? 'Pending (COD)' : 'Paid')
    ).trim();

    const { sanitized, totalAmount } = await sanitizeAndPriceItems(req.body?.items);
    if (sanitized.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Cart cannot be empty when placing an order.',
      });
    }

    const orderNumber = `RS-${Date.now().toString().slice(-6)}`;

    const order = await createOrderRecord({
      userId: req.userId,
      orderNumber,
      items: sanitized,
      totalAmount,
      shippingAddress,
      paymentMethod,
      paymentStatus,
    });

    const syncedOrder = await syncOrderWithShopifyIfConfigured(
      req.userId,
      order,
      !paymentMethod.toLowerCase().includes('cash')
    );

    return res.status(201).json({ ok: true, order: syncedOrder });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not place order. Please try again.',
    });
  }
}

export async function listOrders(req, res) {
  try {
    const orders = await findOrdersByUser(req.userId);
    return res.status(200).json({ ok: true, orders });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load orders.',
    });
  }
}

export async function getOrder(req, res) {
  try {
    const order = await findOrderById(req.userId, req.params.id);
    if (!order) {
      return res.status(404).json({ ok: false, error: 'Order not found.' });
    }
    return res.status(200).json({ ok: true, order });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load order details.',
    });
  }
}

export async function submitOrderReview(req, res) {
  try {
    const rawRating = Number(req.body?.rating);
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      return res.status(400).json({
        ok: false,
        error: 'Please select a star rating between 1 and 5.',
      });
    }

    const review = String(req.body?.review ?? '').trim().slice(0, 1000);
    const result = await saveOrderReviewRecord({
      userId: req.userId,
      orderId: req.params.id,
      rating: rawRating,
      review,
    });

    if (!result.found || !result.order) {
      return res.status(404).json({ ok: false, error: 'Order not found.' });
    }

    if (result.alreadySaved) {
      return res.status(409).json({
        ok: false,
        error: 'Rating and review are already permanently saved for this order.',
        order: result.order,
      });
    }

    return res.status(200).json({ ok: true, order: result.order });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save your rating and review. Please try again.',
    });
  }
}

import crypto from 'node:crypto';
import { createOrderRecord, saveUserCart } from '../repositories/userRepository.js';
import {
  sanitizeAndPriceItems,
  syncOrderWithShopifyIfConfigured,
} from './orderController.js';

function getGoKwikCredentials() {
  const merchantId = String(process.env.GOKWIK_MERCHANT_ID || '').trim();
  const appId = String(process.env.GOKWIK_APP_ID || '').trim();
  const appSecret = String(process.env.GOKWIK_APP_SECRET || '').trim();
  const checkoutUrl =
    String(process.env.GOKWIK_CHECKOUT_URL || '').trim() ||
    'https://pdp.gokwik.co/v4/checkout.html';
  const createOrderUrl =
    String(process.env.GOKWIK_CREATE_ORDER_URL || '').trim() ||
    'https://api-gw-v4.gokwik.co/v3/orders/create';

  return {
    merchantId,
    appId,
    appSecret,
    checkoutUrl,
    createOrderUrl,
    configured: Boolean(merchantId && appId && appSecret),
  };
}

export function verifyGoKwikSignature({
  checkoutId,
  gokwikPaymentId,
  signature,
  appSecret,
}) {
  if (!checkoutId || !gokwikPaymentId || !signature || !appSecret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', appSecret)
    .update(`${checkoutId}|${gokwikPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature).trim(), 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function getPaymentConfig(_req, res) {
  const { merchantId, configured } = getGoKwikCredentials();
  return res.status(200).json({
    ok: true,
    provider: 'gokwik',
    configured,
    mode: configured ? 'live' : 'test',
    merchantId: configured ? merchantId : null,
  });
}

export async function createGatewayOrder(req, res) {
  try {
    const { sanitized, subtotal, shipping, totalAmount } =
      await sanitizeAndPriceItems(req.body?.items);
    if (sanitized.length === 0 || totalAmount <= 0) {
      return res.status(400).json({
        ok: false,
        error: 'Cart cannot be empty when starting GoKwik checkout.',
      });
    }

    const amountPaise = Math.round(totalAmount * 100);
    const { merchantId, appId, appSecret, checkoutUrl, createOrderUrl, configured } =
      getGoKwikCredentials();

    if (!configured) {
      return res.status(200).json({
        ok: true,
        provider: 'gokwik',
        mode: 'test',
        merchantId: 'gokwik_test_merchant',
        checkoutId: `gk_chk_${Date.now()}`,
        checkoutUrl: null,
        amountPaise,
        amountRupees: totalAmount,
        subtotal,
        shipping,
        currency: 'INR',
      });
    }

    const gkRes = await fetch(createOrderUrl, {
      method: 'POST',
      headers: {
        appid: appId,
        appsecret: appSecret,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mid: merchantId,
        amount: totalAmount,
        currency: 'INR',
        merchant_order_id: `RS_${Date.now()}`,
      }),
    });

    const gkData = await gkRes.json().catch(() => null);
    const resolvedCheckoutId =
      gkData?.data?.checkout_id || gkData?.checkout_id || gkData?.id;

    if (!gkRes.ok || !resolvedCheckoutId) {
      return res.status(502).json({
        ok: false,
        error:
          gkData?.message ||
          gkData?.error ||
          'GoKwik could not initialize checkout session. Check your credentials.',
      });
    }

    return res.status(200).json({
      ok: true,
      provider: 'gokwik',
      mode: 'live',
      merchantId,
      checkoutId: String(resolvedCheckoutId),
      checkoutUrl: gkData?.data?.checkout_url || checkoutUrl,
      amountPaise,
      amountRupees: totalAmount,
      subtotal,
      shipping,
      currency: 'INR',
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not initialize GoKwik payment gateway.',
    });
  }
}

export async function verifyGatewayPaymentAndCreateOrder(req, res) {
  try {
    const checkoutId = String(req.body?.checkoutId || '').trim();
    const gokwikPaymentId = String(req.body?.gokwikPaymentId || '').trim();
    const signature = String(req.body?.signature || '').trim();
    const shippingAddress = String(
      req.body?.shippingAddress || 'Standard Delivery'
    ).trim();
    const paymentMethodLabel = String(
      req.body?.paymentMethodLabel || 'GoKwik Online'
    ).trim();

    const { appSecret, configured } = getGoKwikCredentials();

    if (configured) {
      const validSignature = verifyGoKwikSignature({
        checkoutId,
        gokwikPaymentId,
        signature,
        appSecret,
      });

      if (!validSignature) {
        return res.status(400).json({
          ok: false,
          error: 'GoKwik payment signature verification failed.',
        });
      }
    } else if (!checkoutId.startsWith('gk_chk_') || !gokwikPaymentId) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid GoKwik test checkout payment reference.',
      });
    }

    const { sanitized, totalAmount } = await sanitizeAndPriceItems(req.body?.items);
    if (sanitized.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Cart cannot be empty when verifying GoKwik payment.',
      });
    }

    const orderNumber = `RS-${Date.now().toString().slice(-6)}`;
    const order = await createOrderRecord({
      userId: req.userId,
      orderNumber,
      items: sanitized,
      totalAmount,
      shippingAddress,
      paymentMethod: paymentMethodLabel,
      paymentStatus: configured ? 'Paid' : 'Paid (GoKwik Test)',
      gokwikCheckoutId: checkoutId,
      gokwikPaymentId,
    });

    await saveUserCart(req.userId, []);

    const syncedOrder = await syncOrderWithShopifyIfConfigured(
      req.userId,
      order,
      true
    );

    return res.status(201).json({ ok: true, order: syncedOrder });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not finalize GoKwik payment.',
    });
  }
}

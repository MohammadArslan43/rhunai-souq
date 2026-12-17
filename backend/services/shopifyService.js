import { isDbConnected } from '../config/db.js';
import { Product } from '../models/Product.js';

const DEFAULT_API_VERSION = '2025-10';

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function normalizeStoreDomain(raw) {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

export function getShopifyConfig() {
  const storeDomain = normalizeStoreDomain(process.env.SHOPIFY_STORE_DOMAIN);
  const clientId = String(process.env.SHOPIFY_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.SHOPIFY_CLIENT_SECRET || '').trim();
  const adminAccessToken = String(
    process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || ''
  ).trim();
  const apiVersion = String(
    process.env.SHOPIFY_API_VERSION || DEFAULT_API_VERSION
  ).trim();

  const mode = adminAccessToken
    ? 'admin_token'
    : clientId && clientSecret
      ? 'client_credentials'
      : 'unconfigured';

  const configured = Boolean(storeDomain && mode !== 'unconfigured');

  return {
    storeDomain,
    clientId,
    clientSecret,
    adminAccessToken,
    apiVersion,
    mode,
    configured,
  };
}

export function isShopifyConfigured() {
  return getShopifyConfig().configured;
}

export function resetShopifyTokenCache() {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
}

export async function getShopifyAccessToken(forceRefresh = false) {
  const cfg = getShopifyConfig();
  if (!cfg.configured) {
    throw new Error('Shopify is not configured in backend/.env.');
  }

  if (cfg.adminAccessToken) {
    return cfg.adminAccessToken;
  }

  const now = Date.now();
  if (!forceRefresh && cachedToken && cachedTokenExpiresAt > now + 60_000) {
    return cachedToken;
  }

  const tokenRes = await fetch(
    `https://${cfg.storeDomain}/admin/oauth/access_token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: 'client_credentials',
      }),
    }
  );

  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson?.access_token) {
    throw new Error(
      tokenJson?.error_description ||
        tokenJson?.error ||
        `Shopify token exchange failed (${tokenRes.status}).`
    );
  }

  cachedToken = tokenJson.access_token;
  const ttlSeconds = Number(tokenJson.expires_in || 86400);
  cachedTokenExpiresAt = now + ttlSeconds * 1000;
  return cachedToken;
}

async function shopifyAdminFetch(apiPath, options = {}, allowRetry = true) {
  const cfg = getShopifyConfig();
  const token = await getShopifyAccessToken(false);
  const url = `https://${cfg.storeDomain}/admin/api/${cfg.apiVersion}${apiPath}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': token,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && allowRetry && cfg.mode === 'client_credentials') {
    await getShopifyAccessToken(true);
    return shopifyAdminFetch(apiPath, options, false);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errDetail =
      typeof json?.errors === 'string'
        ? json.errors
        : JSON.stringify(json?.errors || json || {});
    throw new Error(`Shopify API error (${res.status}): ${errDetail}`);
  }

  return json;
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Uses the Shopify product type when set; otherwise infers an app category
// from the title so the Home sections and category pills keep working.
function mapCategory(productType, title) {
  const raw = String(productType || '').trim();
  if (raw) return raw;

  const t = String(title || '').toLowerCase();
  if (t.includes('combo')) return 'Combos';
  if (t.includes('talbina')) return 'Talbina Flavours';
  if (/shampoo|hair|comb\b/.test(t)) return 'Hair Care';
  if (t.includes('soap')) return 'Skincare';
  return 'Sunnah Essentials';
}

export function mapShopifyProductToCatalog(shopifyProduct, sortOrder = 0) {
  const variants = Array.isArray(shopifyProduct?.variants)
    ? shopifyProduct.variants
    : [];
  const primaryVariant = variants[0] || {};
  const price = Math.max(1, Math.round(Number(primaryVariant.price || 0)));
  const compareAt = Math.round(
    Number(primaryVariant.compare_at_price || primaryVariant.price || 0)
  );
  const originalPrice = compareAt > price ? compareAt : price;
  const plainDesc = stripHtml(shopifyProduct?.body_html);
  const rawImageUrls = Array.isArray(shopifyProduct?.images)
    ? shopifyProduct.images.map((img) => img?.src).filter(Boolean)
    : [];
  const imageUrl = shopifyProduct?.image?.src || rawImageUrls[0] || null;
  const images = Array.from(
    new Set([...(imageUrl ? [imageUrl] : []), ...rawImageUrls])
  ).slice(0, 5);

  return {
    id: String(shopifyProduct?.handle || `shopify-${shopifyProduct?.id}`),
    title: String(shopifyProduct?.title || 'Ruhani Souq Product'),
    subtitle:
      String(shopifyProduct?.product_type || '').trim() ||
      'Authentic Ruhani Souq Essential',
    category: mapCategory(shopifyProduct?.product_type, shopifyProduct?.title),
    price,
    originalPrice,
    badge: String(shopifyProduct?.tags || '').split(',')[0]?.trim() || 'Shopify',
    freeGift: null,
    accentBg: '#F4F7F2',
    icon: 'sparkles-outline',
    includes: [],
    description:
      plainDesc || 'Crafted for daily Sunnah wellness from Ruhani Souq.',
    imageUrl,
    images,
    shopifyProductId: shopifyProduct?.id ? String(shopifyProduct.id) : null,
    shopifyVariantId: primaryVariant?.id ? String(primaryVariant.id) : null,
    sortOrder,
  };
}

export async function fetchShopifyShopInfo() {
  const data = await shopifyAdminFetch('/shop.json');
  return data?.shop || null;
}

export async function syncShopifyCatalogToDb() {
  if (!isShopifyConfigured()) {
    return { ok: false, skipped: true, syncedCount: 0 };
  }

  const data = await shopifyAdminFetch('/products.json?status=active&limit=50');
  const rawProducts = Array.isArray(data?.products) ? data.products : [];

  const mapped = rawProducts.map((p, idx) =>
    mapShopifyProductToCatalog(p, idx)
  );

  if (isDbConnected() && mapped.length > 0) {
    const ops = mapped.map((item) => ({
      updateOne: {
        filter: { id: item.id },
        update: {
          $set: {
            title: item.title,
            subtitle: item.subtitle,
            category: item.category,
            price: item.price,
            originalPrice: item.originalPrice,
            badge: item.badge,
            description: item.description,
            imageUrl: item.imageUrl,
            images: item.images,
            shopifyProductId: item.shopifyProductId,
            shopifyVariantId: item.shopifyVariantId,
            sortOrder: item.sortOrder,
          },
          $setOnInsert: {
            rating: 4.9,
            reviewCount: 0,
            freeGift: item.freeGift,
            accentBg: item.accentBg,
            icon: item.icon,
            includes: item.includes,
          },
        },
        upsert: true,
      },
    }));
    await Product.bulkWrite(ops);
  }

  return { ok: true, skipped: false, syncedCount: mapped.length, products: mapped };
}

export async function pushOrderToShopify({
  order,
  customer,
  catalogMap,
  isPaid = false,
}) {
  if (!isShopifyConfigured()) {
    return { ok: false, skipped: true };
  }

  const lineItems = (order.items || []).map((item) => {
    const product = catalogMap?.get(item.productId);
    const variantId = product?.shopifyVariantId
      ? Number(product.shopifyVariantId)
      : null;

    if (variantId && Number.isFinite(variantId)) {
      return {
        variant_id: variantId,
        quantity: item.quantity,
      };
    }

    return {
      title: item.title,
      price: String(Number(item.price || 0).toFixed(2)),
      quantity: item.quantity,
    };
  });

  const payload = {
    order: {
      email: customer?.email || undefined,
      phone: customer?.phone || undefined,
      financial_status: isPaid ? 'paid' : 'pending',
      send_receipt: false,
      send_fulfillment_receipt: false,
      note: `Ruhani Souq App Order #${order.orderNumber} | ${order.paymentMethod} | Address: ${order.shippingAddress}`,
      tags: `ruhani-app,${isPaid ? 'prepaid' : 'cod'}`,
      line_items: lineItems,
    },
  };

  const data = await shopifyAdminFetch('/orders.json', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    ok: true,
    shopifyOrderId: data?.order?.id ? String(data.order.id) : null,
    shopifyOrderNumber: data?.order?.name || (data?.order?.order_number ? `#${data.order.order_number}` : null),
  };
}

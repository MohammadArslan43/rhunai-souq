import {
  fetchShopifyShopInfo,
  getShopifyConfig,
  syncShopifyCatalogToDb,
} from '../services/shopifyService.js';

export async function getShopifyStatus(req, res) {
  try {
    const cfg = getShopifyConfig();
    const verify = String(req.query?.verify || '') === '1';

    if (!cfg.configured) {
      return res.status(200).json({
        ok: true,
        configured: false,
        mode: cfg.mode,
        storeDomain: cfg.storeDomain || null,
        connectedShop: null,
      });
    }

    let connectedShop = null;
    let verificationError = null;
    if (verify) {
      try {
        const shop = await fetchShopifyShopInfo();
        connectedShop = shop
          ? { name: shop.name, domain: shop.myshopify_domain || shop.domain }
          : null;
      } catch (err) {
        verificationError =
          err instanceof Error ? err.message : 'Shopify verification failed.';
      }
    }

    return res.status(200).json({
      ok: true,
      configured: true,
      mode: cfg.mode,
      storeDomain: cfg.storeDomain,
      apiVersion: cfg.apiVersion,
      connectedShop,
      verificationError,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not read Shopify integration status.',
    });
  }
}

export async function triggerShopifyProductSync(_req, res) {
  try {
    const result = await syncShopifyCatalogToDb();
    if (result.skipped) {
      return res.status(400).json({
        ok: false,
        error:
          'Shopify credentials are not configured yet in backend/.env (SHOPIFY_STORE_DOMAIN + SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET).',
      });
    }
    return res.status(200).json({
      ok: true,
      syncedCount: result.syncedCount,
      products: result.products,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error:
        err instanceof Error ? err.message : 'Could not sync Shopify products.',
    });
  }
}

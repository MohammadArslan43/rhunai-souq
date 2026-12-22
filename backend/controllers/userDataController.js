import {
  getUserData,
  saveUserAddresses,
  saveUserCart,
  saveUserWishlist,
} from '../repositories/userRepository.js';
import { getCatalogMap } from './productController.js';

const VALID_ADDRESS_LABELS = new Set(['Home', 'Work', 'Other']);

function hydrateCart(rawCart, catalogMap) {
  const hydrated = [];
  for (const entry of rawCart) {
    const product = catalogMap.get(String(entry.productId || ''));
    const quantity = Math.max(1, Number(entry.quantity) || 1);
    if (product) {
      hydrated.push({ product, quantity });
    }
  }
  return hydrated;
}

function sanitizeCartPayload(rawItems, catalogMap) {
  const merged = new Map();
  for (const item of Array.isArray(rawItems) ? rawItems : []) {
    const productId = String(item?.productId || '').trim();
    const quantity = Math.floor(Number(item?.quantity) || 0);
    if (!productId || quantity <= 0 || !catalogMap.has(productId)) continue;
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return Array.from(merged.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

function sanitizeWishlistPayload(rawIds, catalogMap) {
  const seen = new Set();
  const list = [];
  for (const raw of Array.isArray(rawIds) ? rawIds : []) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id) || !catalogMap.has(id)) continue;
    seen.add(id);
    list.push(id);
  }
  return list;
}

function sanitizeAddressesPayload(rawAddresses) {
  const list = [];
  const seenIds = new Set();
  for (const addr of Array.isArray(rawAddresses) ? rawAddresses : []) {
    const id = String(addr?.id || '').trim();
    const fullName = String(addr?.fullName || '').trim();
    const phone = String(addr?.phone || '').trim();
    const street = String(addr?.street || '').trim();
    const city = String(addr?.city || '').trim();
    const pincode = String(addr?.pincode || '').trim();
    if (!id || seenIds.has(id) || !fullName || !phone || !street || !city || !pincode) {
      continue;
    }
    seenIds.add(id);
    const label = VALID_ADDRESS_LABELS.has(addr?.label) ? addr.label : 'Home';
    list.push({
      id,
      label,
      fullName,
      phone,
      street,
      city,
      pincode,
      isDefault: Boolean(addr?.isDefault),
    });
  }
  if (list.length > 0 && !list.some((a) => a.isDefault)) {
    list[0].isDefault = true;
  }
  return list;
}

export async function fetchUserData(req, res) {
  try {
    const [data, catalogMap] = await Promise.all([
      getUserData(req.userId),
      getCatalogMap(),
    ]);
    if (!data) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({
      ok: true,
      cart: hydrateCart(data.cart, catalogMap),
      wishlistIds: data.wishlistIds.filter((id) => catalogMap.has(id)),
      addresses: data.addresses,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load user data from backend.',
    });
  }
}

export async function updateCart(req, res) {
  try {
    const catalogMap = await getCatalogMap();
    const sanitized = sanitizeCartPayload(req.body?.items, catalogMap);
    const saved = await saveUserCart(req.userId, sanitized);
    if (saved === null) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({
      ok: true,
      cart: hydrateCart(saved, catalogMap),
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save cart to backend.',
    });
  }
}

export async function updateWishlist(req, res) {
  try {
    const catalogMap = await getCatalogMap();
    const sanitized = sanitizeWishlistPayload(req.body?.wishlistIds, catalogMap);
    const saved = await saveUserWishlist(req.userId, sanitized);
    if (saved === null) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({
      ok: true,
      wishlistIds: saved,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save wishlist to backend.',
    });
  }
}

export async function updateAddresses(req, res) {
  try {
    const rawAddresses = Array.isArray(req.body?.addresses)
      ? req.body.addresses
      : [];
    const sanitized = sanitizeAddressesPayload(rawAddresses);
    if (rawAddresses.length > 0 && sanitized.length !== rawAddresses.length) {
      return res.status(400).json({
        ok: false,
        error:
          'Every address must include fullName, phone, street, city, and pincode.',
      });
    }
    const saved = await saveUserAddresses(req.userId, sanitized);
    if (saved === null) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({
      ok: true,
      addresses: saved,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save addresses to backend.',
    });
  }
}

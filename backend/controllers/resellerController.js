import { getCatalogMap } from './productController.js';
import {
  calculateWholesalePrice,
  createResellerOrderRecord,
  createResellerPayoutRecord,
  findResellerByUserId,
  listResellerOrdersByUser,
  listResellerPayoutsByUser,
  releaseExpiredReturnWindows,
  releaseResellerOrderMarginRecord,
  RETURN_WINDOW_DAYS,
  updateResellerBankDetailsRecord,
  updateResellerOrderStatusRecord,
  upsertResellerProfile,
} from '../repositories/resellerRepository.js';

const ALLOWED_ORDER_STATUSES = [
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];
const ALLOWED_PAYMENT_METHODS = [
  'Cash on Delivery (Customer)',
  'Online Prepaid',
];

function buildResellerCatalog(catalogMap) {
  return [...catalogMap.values()].map((product) => {
    const wholesalePrice = calculateWholesalePrice(product.price);
    return {
      ...product,
      wholesalePrice,
      suggestedPrice: product.price,
      suggestedProfit: Math.max(0, product.price - wholesalePrice),
    };
  });
}

export async function getResellerDashboard(req, res) {
  try {
    await releaseExpiredReturnWindows(req.userId);

    const [reseller, catalogMap] = await Promise.all([
      findResellerByUserId(req.userId),
      getCatalogMap(),
    ]);

    const catalog = buildResellerCatalog(catalogMap);

    if (!reseller) {
      return res.status(200).json({
        ok: true,
        registered: false,
        returnWindowDays: RETURN_WINDOW_DAYS,
        reseller: null,
        catalog,
        orders: [],
        payouts: [],
      });
    }

    const [orders, payouts] = await Promise.all([
      listResellerOrdersByUser(req.userId),
      listResellerPayoutsByUser(req.userId),
    ]);

    return res.status(200).json({
      ok: true,
      registered: true,
      returnWindowDays: RETURN_WINDOW_DAYS,
      reseller,
      catalog,
      orders,
      payouts,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load reseller dashboard.',
    });
  }
}

export async function registerOrUpdateReseller(req, res) {
  try {
    const businessName = String(req.body?.businessName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const city = String(req.body?.city || '').trim();
    const upiId = String(req.body?.upiId || '').trim();
    const bankAccountName = String(req.body?.bankAccountName || '').trim();
    const bankAccountNumber = String(req.body?.bankAccountNumber || '').trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();
    const defaultMarginPercent = Number(req.body?.defaultMarginPercent ?? 20);

    if (businessName.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid business or shop name (at least 2 characters).',
      });
    }

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid 10-digit WhatsApp / mobile number.',
      });
    }

    if (upiId && !upiId.includes('@')) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid UPI ID (e.g. name@upi).',
      });
    }

    const { created, reseller } = await upsertResellerProfile({
      userId: req.userId,
      businessName,
      phone,
      city,
      upiId,
      bankAccountName,
      bankAccountNumber,
      ifscCode,
      defaultMarginPercent,
    });

    return res.status(created ? 201 : 200).json({ ok: true, reseller });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save reseller profile.',
    });
  }
}

export async function saveResellerBankDetails(req, res) {
  try {
    const reseller = await findResellerByUserId(req.userId);
    if (!reseller) {
      return res.status(403).json({
        ok: false,
        error: 'Please activate your reseller profile first.',
      });
    }

    const upiId = String(req.body?.upiId || '').trim();
    const bankAccountName = String(req.body?.bankAccountName || '').trim();
    const bankAccountNumber = String(req.body?.bankAccountNumber || '')
      .replace(/\s+/g, '')
      .trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();

    if (upiId && !upiId.includes('@')) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid UPI ID (e.g. yourname@okicici).',
      });
    }

    if (bankAccountNumber || ifscCode || bankAccountName) {
      if (!bankAccountName || bankAccountNumber.length < 8 || ifscCode.length < 8) {
        return res.status(400).json({
          ok: false,
          error:
            'Please provide Account Holder Name, valid Account Number, and 11-character IFSC code.',
        });
      }
    }

    if (!upiId && !bankAccountNumber) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter either a UPI ID or Bank Account details.',
      });
    }

    const updated = await updateResellerBankDetailsRecord({
      userId: req.userId,
      upiId,
      bankAccountName,
      bankAccountNumber,
      ifscCode,
    });

    return res.status(200).json({ ok: true, reseller: updated });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save bank and UPI details.',
    });
  }
}

export async function placeResellerOrder(req, res) {
  try {
    const reseller = await findResellerByUserId(req.userId);
    if (!reseller) {
      return res.status(403).json({
        ok: false,
        error: 'Please activate your reseller profile first.',
      });
    }

    const customerName = String(req.body?.customerName || '').trim();
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const shippingAddress = String(req.body?.shippingAddress || '').trim();
    const senderName =
      String(req.body?.senderName || '').trim() || reseller.businessName;
    const notes = String(req.body?.notes || '').trim().slice(0, 300);
    const rawMethod = String(req.body?.paymentMethod || '').trim();
    const paymentMethod = ALLOWED_PAYMENT_METHODS.includes(rawMethod)
      ? rawMethod
      : 'Cash on Delivery (Customer)';

    if (customerName.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter customer name.',
      });
    }

    if (customerPhone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid 10-digit customer phone number.',
      });
    }

    if (shippingAddress.length < 6) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter full customer delivery address with pincode.',
      });
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Select at least one product to place a reseller order.',
      });
    }

    const catalogMap = await getCatalogMap();
    const sanitizedItems = [];

    for (const raw of rawItems) {
      const productId = String(raw?.productId || '').trim();
      const product = catalogMap.get(productId);
      if (!product) {
        return res.status(400).json({
          ok: false,
          error: `Unknown product selected (${productId}).`,
        });
      }

      const quantity = Math.max(1, Math.floor(Number(raw?.quantity) || 1));
      const basePrice = calculateWholesalePrice(product.price);
      const requestedSelling = Math.round(
        Number(raw?.sellingPrice ?? product.price)
      );

      if (!Number.isFinite(requestedSelling) || requestedSelling < basePrice) {
        return res.status(400).json({
          ok: false,
          error: `Selling price for "${product.title}" must be at least ₹${basePrice} (wholesale cost).`,
        });
      }

      const lineProfit = (requestedSelling - basePrice) * quantity;
      sanitizedItems.push({
        productId: product.id,
        title: product.title,
        basePrice,
        sellingPrice: requestedSelling,
        quantity,
        lineProfit,
      });
    }

    const baseTotal = sanitizedItems.reduce(
      (sum, item) => sum + item.basePrice * item.quantity,
      0
    );

    const sellingTotal = sanitizedItems.reduce(
      (sum, item) => sum + item.sellingPrice * item.quantity,
      0
    );
    const shipping = baseTotal >= 499 ? 0 : 60;
    const customerTotal = sellingTotal + shipping;
    const profitAmount = sellingTotal - baseTotal;
    const orderNumber = `RSL-${Date.now().toString().slice(-6)}`;

    const result = await createResellerOrderRecord({
      userId: req.userId,
      resellerId: reseller.id,
      senderName,
      orderNumber,
      customerName,
      customerPhone,
      shippingAddress,
      items: sanitizedItems,
      baseTotal,
      shipping,
      customerTotal,
      profitAmount,
      paymentMethod,
      notes,
    });

    return res.status(201).json({
      ok: true,
      order: result.order,
      reseller: result.reseller,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not place reseller order. Please try again.',
    });
  }
}

export async function updateResellerOrderStatus(req, res) {
  try {
    const status = String(req.body?.status || '').trim();
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        ok: false,
        error: `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}.`,
      });
    }

    const result = await updateResellerOrderStatusRecord({
      userId: req.userId,
      orderId: req.params.id,
      status,
    });
    if (result.notFound) {
      return res.status(404).json({ ok: false, error: 'Reseller order not found.' });
    }
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }

    return res.status(200).json({
      ok: true,
      order: result.order,
      reseller: result.reseller,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not update order status.',
    });
  }
}

export async function releaseResellerOrderMargin(req, res) {
  try {
    const result = await releaseResellerOrderMarginRecord({
      userId: req.userId,
      orderId: req.params.id,
    });
    if (result.notFound) {
      return res.status(404).json({ ok: false, error: 'Reseller order not found.' });
    }
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }

    return res.status(200).json({
      ok: true,
      order: result.order,
      reseller: result.reseller,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not release margin for payout.',
    });
  }
}

export async function requestResellerPayout(req, res) {
  try {
    const reseller = await findResellerByUserId(req.userId);
    if (!reseller) {
      return res.status(403).json({
        ok: false,
        error: 'Please activate your reseller profile first.',
      });
    }

    const payoutMethod =
      req.body?.payoutMethod === 'Bank Transfer' ? 'Bank Transfer' : 'UPI';
    const upiId = String(req.body?.upiId || reseller.upiId || '').trim();
    const amount = Math.round(Number(req.body?.amount ?? reseller.pendingPayout));

    let destination = '';
    if (payoutMethod === 'Bank Transfer') {
      const acct = String(
        req.body?.bankAccountNumber || reseller.bankAccountNumber || ''
      ).trim();
      const ifsc = String(req.body?.ifscCode || reseller.ifscCode || '')
        .trim()
        .toUpperCase();
      if (acct.length < 8 || ifsc.length < 8) {
        return res.status(400).json({
          ok: false,
          error: 'Please save your Bank Account Number and IFSC code first.',
        });
      }
      destination = `A/C ****${acct.slice(-4)} (${ifsc})`;
    } else {
      if (!upiId || !upiId.includes('@')) {
        return res.status(400).json({
          ok: false,
          error: 'Please enter a valid UPI ID (e.g. yourname@okicici) for payout.',
        });
      }
      destination = upiId;
    }

    if (!Number.isFinite(amount) || amount < 1) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid payout amount of at least ₹1.',
      });
    }

    if (amount > (reseller.pendingPayout || 0)) {
      return res.status(400).json({
        ok: false,
        error: `Withdrawable payout balance is ₹${reseller.pendingPayout || 0}. Margins unlock after the 7-day delivery return window.`,
      });
    }

    const result = await createResellerPayoutRecord({
      userId: req.userId,
      payoutMethod,
      destination,
      upiId: payoutMethod === 'UPI' ? upiId : '',
      amount,
    });
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }

    return res.status(201).json({
      ok: true,
      payout: result.payout,
      reseller: result.reseller,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not submit payout request.',
    });
  }
}

import { getCatalogMap } from './productController.js';
import {
  calculateDistributorPrice,
  createDistributorOrderRecord,
  findDistributorByUserId,
  listDistributorOrdersByUser,
  MIN_DISTRIBUTOR_ORDER_AMOUNT,
  updateDistributorOrderStatusRecord,
  upsertDistributorProfile,
} from '../repositories/distributorRepository.js';

const ALLOWED_ORDER_STATUSES = [
  'Confirmed',
  'Dispatched',
  'In Transit',
  'Delivered',
];
const ALLOWED_PAYMENT_METHODS = [
  'Bank Transfer / NEFT',
  'UPI Business',
  'Credit / Invoice',
];

function buildDistributorCatalog(catalogMap) {
  return [...catalogMap.values()].map((product) => {
    const distributorPrice = calculateDistributorPrice(product.price);
    return {
      ...product,
      distributorPrice,
      retailPrice: product.price,
      marginPerUnit: Math.max(0, product.price - distributorPrice),
    };
  });
}

export async function getDistributorDashboard(req, res) {
  try {
    const [distributor, catalogMap] = await Promise.all([
      findDistributorByUserId(req.userId),
      getCatalogMap(),
    ]);

    const catalog = buildDistributorCatalog(catalogMap);

    if (!distributor) {
      return res.status(200).json({
        ok: true,
        registered: false,
        minOrderAmount: MIN_DISTRIBUTOR_ORDER_AMOUNT,
        distributor: null,
        catalog,
        orders: [],
      });
    }

    const orders = await listDistributorOrdersByUser(req.userId);

    return res.status(200).json({
      ok: true,
      registered: true,
      minOrderAmount: MIN_DISTRIBUTOR_ORDER_AMOUNT,
      distributor,
      catalog,
      orders,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load distributor dashboard.',
    });
  }
}

export async function registerOrUpdateDistributor(req, res) {
  try {
    const companyName = String(req.body?.companyName || '').trim();
    const contactPerson = String(req.body?.contactPerson || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const territory = String(req.body?.territory || '').trim();
    const gstNumber = String(req.body?.gstNumber || '')
      .trim()
      .toUpperCase();

    if (companyName.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter agency or company name (at least 2 characters).',
      });
    }

    if (contactPerson.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter contact person name.',
      });
    }

    if (phone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter a valid 10-digit mobile number.',
      });
    }

    const { created, distributor } = await upsertDistributorProfile({
      userId: req.userId,
      companyName,
      contactPerson,
      phone,
      city,
      state,
      territory,
      gstNumber,
    });

    return res.status(created ? 201 : 200).json({ ok: true, distributor });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not save distributor profile.',
    });
  }
}

export async function placeDistributorOrder(req, res) {
  try {
    const distributor = await findDistributorByUserId(req.userId);
    if (!distributor) {
      return res.status(403).json({
        ok: false,
        error: 'Please activate your distributor account first.',
      });
    }

    const deliveryAddress = String(req.body?.deliveryAddress || '').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 300);
    const rawMethod = String(req.body?.paymentMethod || '').trim();
    const paymentMethod = ALLOWED_PAYMENT_METHODS.includes(rawMethod)
      ? rawMethod
      : 'Bank Transfer / NEFT';

    if (deliveryAddress.length < 6) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter warehouse or shop delivery address with pincode.',
      });
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Select at least one product for your bulk distributor order.',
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
      const distributorPrice = calculateDistributorPrice(product.price);
      sanitizedItems.push({
        productId: product.id,
        title: product.title,
        retailPrice: product.price,
        distributorPrice,
        quantity,
        lineTotal: distributorPrice * quantity,
      });
    }

    const subtotal = sanitizedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    if (subtotal < MIN_DISTRIBUTOR_ORDER_AMOUNT) {
      return res.status(400).json({
        ok: false,
        error: `Minimum order value for Distributor Panel is ₹${MIN_DISTRIBUTOR_ORDER_AMOUNT}. Current order total is ₹${subtotal}.`,
      });
    }

    const shipping = 0;
    const totalAmount = subtotal + shipping;
    const estimatedRetailValue = sanitizedItems.reduce(
      (sum, i) => sum + i.retailPrice * i.quantity,
      0
    );
    const estimatedMargin = Math.max(0, estimatedRetailValue - subtotal);
    const orderNumber = `DST-${Date.now().toString().slice(-6)}`;

    const result = await createDistributorOrderRecord({
      userId: req.userId,
      distributorId: distributor.id,
      orderNumber,
      deliveryAddress,
      items: sanitizedItems,
      subtotal,
      shipping,
      totalAmount,
      estimatedRetailValue,
      estimatedMargin,
      paymentMethod,
      notes,
    });

    return res.status(201).json({
      ok: true,
      order: result.order,
      distributor: result.distributor,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not place distributor order. Please try again.',
    });
  }
}

export async function updateDistributorOrderStatus(req, res) {
  try {
    const status = String(req.body?.status || '').trim();
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        ok: false,
        error: `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}.`,
      });
    }

    const order = await updateDistributorOrderStatusRecord({
      userId: req.userId,
      orderId: req.params.id,
      status,
    });
    if (!order) {
      return res
        .status(404)
        .json({ ok: false, error: 'Distributor order not found.' });
    }

    return res.status(200).json({ ok: true, order });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not update distributor order status.',
    });
  }
}

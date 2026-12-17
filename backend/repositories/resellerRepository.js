import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDbConnected } from '../config/db.js';
import { Reseller } from '../models/Reseller.js';
import { ResellerOrder } from '../models/ResellerOrder.js';
import { ResellerPayout } from '../models/ResellerPayout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const RESELLERS_FILE = path.join(DATA_DIR, 'resellers.json');
const RESELLER_ORDERS_FILE = path.join(DATA_DIR, 'reseller-orders.json');
const RESELLER_PAYOUTS_FILE = path.join(DATA_DIR, 'reseller-payouts.json');

export const RETURN_WINDOW_DAYS = 7;

export function calculateWholesalePrice(retailPrice) {
  return Math.max(1, Math.round(Number(retailPrice || 0) * 0.85));
}

async function readLocalArray(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeLocalArray(filePath, data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${filePath}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpFile, filePath);
}

function generateReferralCode(businessName) {
  const prefix = String(businessName || 'RUH')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'R');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

export async function findResellerByUserId(userId) {
  if (isDbConnected()) {
    const doc = await Reseller.findOne({ userId });
    return doc ? doc.toSafeJSON() : null;
  }
  const rows = await readLocalArray(RESELLERS_FILE);
  return rows.find((r) => r.userId === userId) || null;
}

export async function upsertResellerProfile({
  userId,
  businessName,
  phone,
  city,
  upiId = '',
  bankAccountName = '',
  bankAccountNumber = '',
  ifscCode = '',
  defaultMarginPercent,
}) {
  const cleanMargin = Math.min(
    200,
    Math.max(0, Math.round(Number(defaultMarginPercent ?? 20)))
  );

  if (isDbConnected()) {
    const existing = await Reseller.findOne({ userId });
    if (existing) {
      existing.businessName = businessName;
      existing.phone = phone;
      existing.city = city;
      existing.upiId = upiId;
      if (bankAccountName) existing.bankAccountName = bankAccountName;
      if (bankAccountNumber) existing.bankAccountNumber = bankAccountNumber;
      if (ifscCode) existing.ifscCode = ifscCode;
      existing.defaultMarginPercent = cleanMargin;
      await existing.save();
      return { created: false, reseller: existing.toSafeJSON() };
    }

    const created = await Reseller.create({
      userId,
      businessName,
      phone,
      city,
      upiId,
      bankAccountName,
      bankAccountNumber,
      ifscCode,
      referralCode: generateReferralCode(businessName),
      defaultMarginPercent: cleanMargin,
      status: 'Active',
    });
    return { created: true, reseller: created.toSafeJSON() };
  }

  const rows = await readLocalArray(RESELLERS_FILE);
  const idx = rows.findIndex((r) => r.userId === userId);
  const now = new Date().toISOString();

  if (idx !== -1) {
    rows[idx] = {
      ...rows[idx],
      businessName,
      phone,
      city,
      upiId,
      bankAccountName: bankAccountName || rows[idx].bankAccountName || '',
      bankAccountNumber: bankAccountNumber || rows[idx].bankAccountNumber || '',
      ifscCode: ifscCode || rows[idx].ifscCode || '',
      defaultMarginPercent: cleanMargin,
    };
    await writeLocalArray(RESELLERS_FILE, rows);
    return { created: false, reseller: rows[idx] };
  }

  const record = {
    id: crypto.randomUUID(),
    userId,
    businessName,
    phone,
    city,
    upiId,
    bankAccountName,
    bankAccountNumber,
    ifscCode,
    referralCode: generateReferralCode(businessName),
    status: 'Active',
    defaultMarginPercent: cleanMargin,
    totalOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
    totalProfit: 0,
    upcomingMargin: 0,
    returnLockedMargin: 0,
    pendingPayout: 0,
    paidOutAmount: 0,
    createdAt: now,
  };
  rows.unshift(record);
  await writeLocalArray(RESELLERS_FILE, rows);
  return { created: true, reseller: record };
}

export async function updateResellerBankDetailsRecord({
  userId,
  upiId,
  bankAccountName,
  bankAccountNumber,
  ifscCode,
}) {
  if (isDbConnected()) {
    const doc = await Reseller.findOneAndUpdate(
      { userId },
      {
        $set: {
          upiId,
          bankAccountName,
          bankAccountNumber,
          ifscCode: String(ifscCode || '').toUpperCase(),
        },
      },
      { new: true, runValidators: true }
    );
    return doc ? doc.toSafeJSON() : null;
  }

  const rows = await readLocalArray(RESELLERS_FILE);
  const idx = rows.findIndex((r) => r.userId === userId);
  if (idx === -1) return null;
  rows[idx] = {
    ...rows[idx],
    upiId,
    bankAccountName,
    bankAccountNumber,
    ifscCode: String(ifscCode || '').toUpperCase(),
  };
  await writeLocalArray(RESELLERS_FILE, rows);
  return rows[idx];
}

export async function listResellerOrdersByUser(userId) {
  if (isDbConnected()) {
    const docs = await ResellerOrder.find({ resellerUserId: userId }).sort({
      createdAt: -1,
    });
    return docs.map((d) => d.toSafeJSON());
  }
  const rows = await readLocalArray(RESELLER_ORDERS_FILE);
  return rows.filter((o) => o.resellerUserId === userId);
}

export async function releaseExpiredReturnWindows(userId) {
  const now = new Date();
  if (isDbConnected()) {
    const expired = await ResellerOrder.find({
      resellerUserId: userId,
      status: 'Delivered',
      payoutStatus: 'In Return Window',
      returnWindowEndsAt: { $lte: now },
    });
    for (const order of expired) {
      await releaseResellerOrderMarginRecord({
        userId,
        orderId: order._id.toString(),
      });
    }
    return;
  }

  const orders = await readLocalArray(RESELLER_ORDERS_FILE);
  const due = orders.filter(
    (o) =>
      o.resellerUserId === userId &&
      o.status === 'Delivered' &&
      o.payoutStatus === 'In Return Window' &&
      o.returnWindowEndsAt &&
      new Date(o.returnWindowEndsAt) <= now
  );
  for (const order of due) {
    await releaseResellerOrderMarginRecord({ userId, orderId: order.id });
  }
}

export async function createResellerOrderRecord({
  userId,
  resellerId,
  senderName,
  orderNumber,
  customerName,
  customerPhone,
  shippingAddress,
  items,
  baseTotal,
  shipping,
  customerTotal,
  profitAmount,
  paymentMethod,
  notes,
}) {
  if (isDbConnected()) {
    const orderDoc = await ResellerOrder.create({
      resellerUserId: userId,
      resellerId,
      senderName,
      orderNumber,
      customerName,
      customerPhone,
      shippingAddress,
      items,
      baseTotal,
      shipping,
      customerTotal,
      profitAmount,
      paymentMethod,
      notes,
      status: 'Confirmed',
      payoutStatus: 'Upcoming',
    });

    const updatedReseller = await Reseller.findOneAndUpdate(
      { userId },
      {
        $inc: {
          totalOrders: 1,
          totalRevenue: customerTotal,
          totalProfit: profitAmount,
          upcomingMargin: profitAmount,
        },
      },
      { new: true }
    );

    return {
      order: orderDoc.toSafeJSON(),
      reseller: updatedReseller ? updatedReseller.toSafeJSON() : null,
    };
  }

  const orders = await readLocalArray(RESELLER_ORDERS_FILE);
  const now = new Date().toISOString();
  const order = {
    id: crypto.randomUUID(),
    resellerUserId: userId,
    resellerId,
    senderName,
    orderNumber,
    customerName,
    customerPhone,
    shippingAddress,
    items,
    baseTotal,
    shipping,
    customerTotal,
    profitAmount,
    paymentMethod,
    payoutStatus: 'Upcoming',
    status: 'Confirmed',
    deliveredAt: null,
    returnWindowEndsAt: null,
    marginReleasedAt: null,
    notes: notes || '',
    createdAt: now,
  };
  orders.unshift(order);
  await writeLocalArray(RESELLER_ORDERS_FILE, orders);

  const resellers = await readLocalArray(RESELLERS_FILE);
  const rIdx = resellers.findIndex((r) => r.userId === userId);
  if (rIdx !== -1) {
    resellers[rIdx] = {
      ...resellers[rIdx],
      totalOrders: (resellers[rIdx].totalOrders || 0) + 1,
      totalRevenue: (resellers[rIdx].totalRevenue || 0) + customerTotal,
      totalProfit: (resellers[rIdx].totalProfit || 0) + profitAmount,
      upcomingMargin: (resellers[rIdx].upcomingMargin || 0) + profitAmount,
    };
    await writeLocalArray(RESELLERS_FILE, resellers);
  }

  return { order, reseller: rIdx !== -1 ? resellers[rIdx] : null };
}

export async function updateResellerOrderStatusRecord({ userId, orderId, status }) {
  const now = new Date();
  const sevenDaysMs = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

  if (isDbConnected()) {
    const existing = await ResellerOrder.findOne({
      _id: orderId,
      resellerUserId: userId,
    });
    if (!existing) return { ok: false, notFound: true };

    if (
      existing.status === 'Cancelled' ||
      existing.status === 'Returned' ||
      existing.payoutStatus === 'Eligible' ||
      existing.payoutStatus === 'Settled'
    ) {
      return {
        ok: false,
        error: `Order is already finalized (${existing.status} / ${existing.payoutStatus}).`,
      };
    }

    const profit = Number(existing.profitAmount || 0);
    const revenue = Number(existing.customerTotal || 0);

    if (status === 'Delivered' && existing.status !== 'Delivered') {
      existing.status = 'Delivered';
      existing.deliveredAt = now;
      existing.returnWindowEndsAt = new Date(now.getTime() + sevenDaysMs);
      existing.payoutStatus = 'In Return Window';
      await existing.save();

      const updatedReseller = await Reseller.findOneAndUpdate(
        { userId },
        {
          $inc: {
            upcomingMargin: -profit,
            returnLockedMargin: profit,
          },
        },
        { new: true }
      );
      return {
        ok: true,
        order: existing.toSafeJSON(),
        reseller: updatedReseller ? updatedReseller.toSafeJSON() : null,
      };
    }

    if (status === 'Cancelled' || status === 'Returned') {
      if (status === 'Cancelled' && existing.status === 'Delivered') {
        return {
          ok: false,
          error: 'Delivered orders must be marked Returned instead of Cancelled.',
        };
      }
      if (status === 'Returned' && existing.status !== 'Delivered') {
        return {
          ok: false,
          error: 'Only delivered orders can be marked Returned.',
        };
      }

      const fromReturnWindow = existing.payoutStatus === 'In Return Window';
      existing.status = status;
      existing.payoutStatus = 'Forfeited';
      await existing.save();

      const incPatch = {
        cancelledOrders: 1,
        totalRevenue: -revenue,
        totalProfit: -profit,
        ...(fromReturnWindow
          ? { returnLockedMargin: -profit }
          : { upcomingMargin: -profit }),
      };

      const updatedReseller = await Reseller.findOneAndUpdate(
        { userId },
        { $inc: incPatch },
        { new: true }
      );
      return {
        ok: true,
        order: existing.toSafeJSON(),
        reseller: updatedReseller ? updatedReseller.toSafeJSON() : null,
      };
    }

    existing.status = status;
    await existing.save();
    return { ok: true, order: existing.toSafeJSON(), reseller: null };
  }

  const orders = await readLocalArray(RESELLER_ORDERS_FILE);
  const idx = orders.findIndex(
    (o) => o.id === orderId && o.resellerUserId === userId
  );
  if (idx === -1) return { ok: false, notFound: true };

  const existing = orders[idx];
  if (
    existing.status === 'Cancelled' ||
    existing.status === 'Returned' ||
    existing.payoutStatus === 'Eligible' ||
    existing.payoutStatus === 'Settled'
  ) {
    return {
      ok: false,
      error: `Order is already finalized (${existing.status} / ${existing.payoutStatus}).`,
    };
  }

  const profit = Number(existing.profitAmount || 0);
  const revenue = Number(existing.customerTotal || 0);
  const resellers = await readLocalArray(RESELLERS_FILE);
  const rIdx = resellers.findIndex((r) => r.userId === userId);

  if (status === 'Delivered' && existing.status !== 'Delivered') {
    orders[idx] = {
      ...existing,
      status: 'Delivered',
      deliveredAt: now.toISOString(),
      returnWindowEndsAt: new Date(now.getTime() + sevenDaysMs).toISOString(),
      payoutStatus: 'In Return Window',
    };
    await writeLocalArray(RESELLER_ORDERS_FILE, orders);

    if (rIdx !== -1) {
      resellers[rIdx] = {
        ...resellers[rIdx],
        upcomingMargin: Math.max(0, (resellers[rIdx].upcomingMargin || 0) - profit),
        returnLockedMargin: (resellers[rIdx].returnLockedMargin || 0) + profit,
      };
      await writeLocalArray(RESELLERS_FILE, resellers);
    }

    return {
      ok: true,
      order: orders[idx],
      reseller: rIdx !== -1 ? resellers[rIdx] : null,
    };
  }

  if (status === 'Cancelled' || status === 'Returned') {
    if (status === 'Cancelled' && existing.status === 'Delivered') {
      return {
        ok: false,
        error: 'Delivered orders must be marked Returned instead of Cancelled.',
      };
    }
    if (status === 'Returned' && existing.status !== 'Delivered') {
      return {
        ok: false,
        error: 'Only delivered orders can be marked Returned.',
      };
    }

    const fromReturnWindow = existing.payoutStatus === 'In Return Window';
    orders[idx] = {
      ...existing,
      status,
      payoutStatus: 'Forfeited',
    };
    await writeLocalArray(RESELLER_ORDERS_FILE, orders);

    if (rIdx !== -1) {
      resellers[rIdx] = {
        ...resellers[rIdx],
        cancelledOrders: (resellers[rIdx].cancelledOrders || 0) + 1,
        totalRevenue: Math.max(0, (resellers[rIdx].totalRevenue || 0) - revenue),
        totalProfit: Math.max(0, (resellers[rIdx].totalProfit || 0) - profit),
        upcomingMargin: fromReturnWindow
          ? resellers[rIdx].upcomingMargin || 0
          : Math.max(0, (resellers[rIdx].upcomingMargin || 0) - profit),
        returnLockedMargin: fromReturnWindow
          ? Math.max(0, (resellers[rIdx].returnLockedMargin || 0) - profit)
          : resellers[rIdx].returnLockedMargin || 0,
      };
      await writeLocalArray(RESELLERS_FILE, resellers);
    }

    return {
      ok: true,
      order: orders[idx],
      reseller: rIdx !== -1 ? resellers[rIdx] : null,
    };
  }

  orders[idx] = { ...existing, status };
  await writeLocalArray(RESELLER_ORDERS_FILE, orders);
  return { ok: true, order: orders[idx], reseller: null };
}

export async function releaseResellerOrderMarginRecord({ userId, orderId }) {
  const now = new Date();

  if (isDbConnected()) {
    const orderDoc = await ResellerOrder.findOneAndUpdate(
      {
        _id: orderId,
        resellerUserId: userId,
        status: 'Delivered',
        payoutStatus: 'In Return Window',
      },
      {
        $set: {
          payoutStatus: 'Eligible',
          marginReleasedAt: now,
        },
      },
      { new: true }
    );

    if (!orderDoc) {
      const existing = await ResellerOrder.findOne({
        _id: orderId,
        resellerUserId: userId,
      });
      if (!existing) return { ok: false, notFound: true };
      return {
        ok: false,
        error: `Cannot release margin while order is in "${existing.status}" / "${existing.payoutStatus}" state.`,
      };
    }

    const profit = Number(orderDoc.profitAmount || 0);
    const updatedReseller = await Reseller.findOneAndUpdate(
      { userId },
      {
        $inc: {
          returnLockedMargin: -profit,
          pendingPayout: profit,
        },
      },
      { new: true }
    );

    return {
      ok: true,
      order: orderDoc.toSafeJSON(),
      reseller: updatedReseller ? updatedReseller.toSafeJSON() : null,
    };
  }

  const orders = await readLocalArray(RESELLER_ORDERS_FILE);
  const idx = orders.findIndex(
    (o) => o.id === orderId && o.resellerUserId === userId
  );
  if (idx === -1) return { ok: false, notFound: true };

  const existing = orders[idx];
  if (
    existing.status !== 'Delivered' ||
    existing.payoutStatus !== 'In Return Window'
  ) {
    return {
      ok: false,
      error: `Cannot release margin while order is in "${existing.status}" / "${existing.payoutStatus}" state.`,
    };
  }

  const profit = Number(existing.profitAmount || 0);
  orders[idx] = {
    ...existing,
    payoutStatus: 'Eligible',
    marginReleasedAt: now.toISOString(),
  };
  await writeLocalArray(RESELLER_ORDERS_FILE, orders);

  const resellers = await readLocalArray(RESELLERS_FILE);
  const rIdx = resellers.findIndex((r) => r.userId === userId);
  if (rIdx !== -1) {
    resellers[rIdx] = {
      ...resellers[rIdx],
      returnLockedMargin: Math.max(
        0,
        (resellers[rIdx].returnLockedMargin || 0) - profit
      ),
      pendingPayout: (resellers[rIdx].pendingPayout || 0) + profit,
    };
    await writeLocalArray(RESELLERS_FILE, resellers);
  }

  return {
    ok: true,
    order: orders[idx],
    reseller: rIdx !== -1 ? resellers[rIdx] : null,
  };
}

export async function listResellerPayoutsByUser(userId) {
  if (isDbConnected()) {
    const docs = await ResellerPayout.find({ resellerUserId: userId }).sort({
      createdAt: -1,
    });
    return docs.map((d) => d.toSafeJSON());
  }
  const rows = await readLocalArray(RESELLER_PAYOUTS_FILE);
  return rows.filter((p) => p.resellerUserId === userId);
}

export async function createResellerPayoutRecord({
  userId,
  payoutMethod = 'UPI',
  destination,
  upiId = '',
  amount,
}) {
  const cleanAmount = Math.round(Number(amount));
  const payoutNumber = `PAY-${Date.now().toString().slice(-6)}`;

  if (isDbConnected()) {
    const updatedReseller = await Reseller.findOneAndUpdate(
      { userId, pendingPayout: { $gte: cleanAmount } },
      {
        $inc: {
          pendingPayout: -cleanAmount,
          paidOutAmount: cleanAmount,
        },
      },
      { new: true }
    );
    if (!updatedReseller) {
      return { ok: false, error: 'Insufficient withdrawable payout balance.' };
    }

    const payoutDoc = await ResellerPayout.create({
      resellerUserId: userId,
      resellerId: updatedReseller._id.toString(),
      payoutNumber,
      amount: cleanAmount,
      payoutMethod,
      destination,
      upiId,
      status: 'Requested',
    });

    return {
      ok: true,
      payout: payoutDoc.toSafeJSON(),
      reseller: updatedReseller.toSafeJSON(),
    };
  }

  const resellers = await readLocalArray(RESELLERS_FILE);
  const idx = resellers.findIndex((r) => r.userId === userId);
  if (idx === -1 || (resellers[idx].pendingPayout || 0) < cleanAmount) {
    return { ok: false, error: 'Insufficient withdrawable payout balance.' };
  }

  resellers[idx] = {
    ...resellers[idx],
    pendingPayout: (resellers[idx].pendingPayout || 0) - cleanAmount,
    paidOutAmount: (resellers[idx].paidOutAmount || 0) + cleanAmount,
  };
  await writeLocalArray(RESELLERS_FILE, resellers);

  const payouts = await readLocalArray(RESELLER_PAYOUTS_FILE);
  const payout = {
    id: crypto.randomUUID(),
    resellerUserId: userId,
    resellerId: resellers[idx].id,
    payoutNumber,
    amount: cleanAmount,
    payoutMethod,
    destination,
    upiId,
    status: 'Requested',
    createdAt: new Date().toISOString(),
  };
  payouts.unshift(payout);
  await writeLocalArray(RESELLER_PAYOUTS_FILE, payouts);

  return { ok: true, payout, reseller: resellers[idx] };
}

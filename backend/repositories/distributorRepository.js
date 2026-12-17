import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDbConnected } from '../config/db.js';
import { Distributor } from '../models/Distributor.js';
import { DistributorOrder } from '../models/DistributorOrder.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DISTRIBUTORS_FILE = path.join(DATA_DIR, 'distributors.json');
const DISTRIBUTOR_ORDERS_FILE = path.join(DATA_DIR, 'distributor-orders.json');

export const MIN_DISTRIBUTOR_ORDER_AMOUNT = 5000;

export function calculateDistributorPrice(retailPrice) {
  return Math.max(1, Math.round(Number(retailPrice || 0) * 0.7));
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

function generateDistributorCode(companyName) {
  const prefix = String(companyName || 'DST')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'D');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `DST-${prefix}${suffix}`;
}

export async function findDistributorByUserId(userId) {
  if (isDbConnected()) {
    const doc = await Distributor.findOne({ userId });
    return doc ? doc.toSafeJSON() : null;
  }
  const rows = await readLocalArray(DISTRIBUTORS_FILE);
  return rows.find((d) => d.userId === userId) || null;
}

export async function upsertDistributorProfile({
  userId,
  companyName,
  contactPerson,
  phone,
  city,
  state,
  territory,
  gstNumber,
}) {
  if (isDbConnected()) {
    const existing = await Distributor.findOne({ userId });
    if (existing) {
      existing.companyName = companyName;
      existing.contactPerson = contactPerson;
      existing.phone = phone;
      existing.city = city;
      existing.state = state;
      existing.territory = territory;
      existing.gstNumber = gstNumber;
      existing.minOrderAmount = MIN_DISTRIBUTOR_ORDER_AMOUNT;
      await existing.save();
      return { created: false, distributor: existing.toSafeJSON() };
    }

    const created = await Distributor.create({
      userId,
      companyName,
      contactPerson,
      phone,
      city,
      state,
      territory,
      gstNumber,
      distributorCode: generateDistributorCode(companyName),
      discountPercent: 30,
      minOrderAmount: MIN_DISTRIBUTOR_ORDER_AMOUNT,
      status: 'Active',
    });
    return { created: true, distributor: created.toSafeJSON() };
  }

  const rows = await readLocalArray(DISTRIBUTORS_FILE);
  const idx = rows.findIndex((d) => d.userId === userId);
  const now = new Date().toISOString();

  if (idx !== -1) {
    rows[idx] = {
      ...rows[idx],
      companyName,
      contactPerson,
      phone,
      city,
      state,
      territory,
      gstNumber,
      minOrderAmount: MIN_DISTRIBUTOR_ORDER_AMOUNT,
    };
    await writeLocalArray(DISTRIBUTORS_FILE, rows);
    return { created: false, distributor: rows[idx] };
  }

  const record = {
    id: crypto.randomUUID(),
    userId,
    companyName,
    contactPerson,
    phone,
    city,
    state,
    territory,
    gstNumber,
    distributorCode: generateDistributorCode(companyName),
    discountPercent: 30,
    minOrderAmount: MIN_DISTRIBUTOR_ORDER_AMOUNT,
    status: 'Active',
    totalOrders: 0,
    totalOrderValue: 0,
    totalRetailValue: 0,
    totalEstimatedMargin: 0,
    createdAt: now,
  };
  rows.unshift(record);
  await writeLocalArray(DISTRIBUTORS_FILE, rows);
  return { created: true, distributor: record };
}

export async function listDistributorOrdersByUser(userId) {
  if (isDbConnected()) {
    const docs = await DistributorOrder.find({ distributorUserId: userId }).sort({
      createdAt: -1,
    });
    return docs.map((d) => d.toSafeJSON());
  }
  const rows = await readLocalArray(DISTRIBUTOR_ORDERS_FILE);
  return rows.filter((o) => o.distributorUserId === userId);
}

export async function createDistributorOrderRecord({
  userId,
  distributorId,
  orderNumber,
  deliveryAddress,
  items,
  subtotal,
  shipping,
  totalAmount,
  estimatedRetailValue,
  estimatedMargin,
  paymentMethod,
  notes,
}) {
  if (isDbConnected()) {
    const orderDoc = await DistributorOrder.create({
      distributorUserId: userId,
      distributorId,
      orderNumber,
      deliveryAddress,
      items,
      subtotal,
      shipping,
      totalAmount,
      estimatedRetailValue,
      estimatedMargin,
      paymentMethod,
      notes,
      status: 'Confirmed',
      paymentStatus: 'Pending',
    });

    const updatedDistributor = await Distributor.findOneAndUpdate(
      { userId },
      {
        $inc: {
          totalOrders: 1,
          totalOrderValue: totalAmount,
          totalRetailValue: estimatedRetailValue,
          totalEstimatedMargin: estimatedMargin,
        },
      },
      { new: true }
    );

    return {
      order: orderDoc.toSafeJSON(),
      distributor: updatedDistributor ? updatedDistributor.toSafeJSON() : null,
    };
  }

  const orders = await readLocalArray(DISTRIBUTOR_ORDERS_FILE);
  const now = new Date().toISOString();
  const order = {
    id: crypto.randomUUID(),
    distributorUserId: userId,
    distributorId,
    orderNumber,
    deliveryAddress,
    items,
    subtotal,
    shipping,
    totalAmount,
    estimatedRetailValue,
    estimatedMargin,
    paymentMethod,
    paymentStatus: 'Pending',
    status: 'Confirmed',
    notes: notes || '',
    createdAt: now,
  };
  orders.unshift(order);
  await writeLocalArray(DISTRIBUTOR_ORDERS_FILE, orders);

  const distributors = await readLocalArray(DISTRIBUTORS_FILE);
  const dIdx = distributors.findIndex((d) => d.userId === userId);
  if (dIdx !== -1) {
    distributors[dIdx] = {
      ...distributors[dIdx],
      totalOrders: (distributors[dIdx].totalOrders || 0) + 1,
      totalOrderValue: (distributors[dIdx].totalOrderValue || 0) + totalAmount,
      totalRetailValue:
        (distributors[dIdx].totalRetailValue || 0) + estimatedRetailValue,
      totalEstimatedMargin:
        (distributors[dIdx].totalEstimatedMargin || 0) + estimatedMargin,
    };
    await writeLocalArray(DISTRIBUTORS_FILE, distributors);
  }

  return { order, distributor: dIdx !== -1 ? distributors[dIdx] : null };
}

export async function updateDistributorOrderStatusRecord({
  userId,
  orderId,
  status,
}) {
  const paymentStatus = status === 'Delivered' ? 'Verified' : 'Pending';
  if (isDbConnected()) {
    const doc = await DistributorOrder.findOneAndUpdate(
      { _id: orderId, distributorUserId: userId },
      { $set: { status, paymentStatus } },
      { new: true, runValidators: true }
    );
    return doc ? doc.toSafeJSON() : null;
  }

  const orders = await readLocalArray(DISTRIBUTOR_ORDERS_FILE);
  const idx = orders.findIndex(
    (o) => o.id === orderId && o.distributorUserId === userId
  );
  if (idx === -1) return null;
  orders[idx] = { ...orders[idx], status, paymentStatus };
  await writeLocalArray(DISTRIBUTOR_ORDERS_FILE, orders);
  return orders[idx];
}

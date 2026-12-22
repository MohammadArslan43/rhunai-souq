import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDbConnected } from '../config/db.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ProductReview } from '../models/ProductReview.js';
import { User } from '../models/User.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');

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

function toSafeUser(record) {
  return {
    id: record.id || record._id?.toString(),
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    lastLoginAt: record.lastLoginAt ?? null,
    createdAt: record.createdAt,
  };
}

export async function findDuplicateUser(email, phoneNormalized) {
  if (isDbConnected()) {
    return User.findOne({
      $or: [{ email }, { phoneNormalized }],
    }).lean();
  }

  const users = await readLocalArray(USERS_FILE);
  return (
    users.find(
      (u) => u.email === email || u.phoneNormalized === phoneNormalized
    ) || null
  );
}

export async function createUserRecord({
  fullName,
  email,
  phone,
  phoneNormalized,
  passwordHash,
  firebaseUid = null,
  authProvider = 'local',
}) {
  if (isDbConnected()) {
    const user = await User.create({
      fullName,
      email,
      phone,
      phoneNormalized,
      passwordHash,
      firebaseUid,
      authProvider,
      lastLoginAt: new Date(),
    });
    return user.toSafeJSON();
  }

  const users = await readLocalArray(USERS_FILE);
  const now = new Date().toISOString();
  const newUser = {
    id: crypto.randomUUID(),
    fullName,
    email,
    phone,
    phoneNormalized,
    firebaseUid,
    authProvider,
    passwordHash,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };
  users.push(newUser);
  await writeLocalArray(USERS_FILE, users);
  return toSafeUser(newUser);
}

export async function upsertFirebaseUser({
  firebaseUid,
  email,
  fullName,
  phone,
  phoneNormalized,
  placeholderPasswordHash,
}) {
  const now = new Date();
  if (isDbConnected()) {
    let user = await User.findOne({
      $or: [{ firebaseUid }, ...(email ? [{ email }] : [])],
    });

    if (user) {
      user.firebaseUid = firebaseUid;
      user.authProvider = 'firebase';
      user.lastLoginAt = now;
      if (!user.fullName && fullName) {
        user.fullName = fullName;
      }
      if (!user.phone && phone && phoneNormalized) {
        user.phone = phone;
        user.phoneNormalized = phoneNormalized;
      }
      await user.save();
      return user.toSafeJSON();
    }

    const effectivePhoneNorm = phoneNormalized || `fb:${firebaseUid}`;
    if (phoneNormalized) {
      const phoneConflict = await User.findOne({
        phoneNormalized: effectivePhoneNorm,
      }).lean();
      if (phoneConflict) {
        const err = new Error('Duplicate phone');
        err.code = 11000;
        err.field = 'phone';
        throw err;
      }
    }

    const created = await User.create({
      fullName: fullName || (email ? email.split('@')[0] : 'Ruhani Member'),
      email,
      phone: phone || '',
      phoneNormalized: effectivePhoneNorm,
      firebaseUid,
      authProvider: 'firebase',
      passwordHash: placeholderPasswordHash,
      lastLoginAt: now,
    });
    return created.toSafeJSON();
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex(
    (u) => u.firebaseUid === firebaseUid || (email && u.email === email)
  );
  if (idx !== -1) {
    users[idx].firebaseUid = firebaseUid;
    users[idx].authProvider = 'firebase';
    users[idx].lastLoginAt = now.toISOString();
    users[idx].updatedAt = now.toISOString();
    if (!users[idx].fullName && fullName) {
      users[idx].fullName = fullName;
    }
    if (!users[idx].phone && phone && phoneNormalized) {
      users[idx].phone = phone;
      users[idx].phoneNormalized = phoneNormalized;
    }
    await writeLocalArray(USERS_FILE, users);
    return toSafeUser(users[idx]);
  }

  const effectivePhoneNorm = phoneNormalized || `fb:${firebaseUid}`;
  if (
    phoneNormalized &&
    users.some((u) => u.phoneNormalized === effectivePhoneNorm)
  ) {
    const err = new Error('Duplicate phone');
    err.code = 11000;
    err.field = 'phone';
    throw err;
  }

  return createUserRecord({
    fullName: fullName || (email ? email.split('@')[0] : 'Ruhani Member'),
    email,
    phone: phone || '',
    phoneNormalized: effectivePhoneNorm,
    passwordHash: placeholderPasswordHash,
    firebaseUid,
    authProvider: 'firebase',
  });
}

export async function findUserForLogin({ isEmail, email, phoneNormalized }) {
  if (isDbConnected()) {
    const query = isEmail ? { email } : { phoneNormalized };
    const doc = await User.findOne(query).select('+passwordHash');
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      passwordHash: doc.passwordHash,
      safeUser: doc.toSafeJSON(),
      _doc: doc,
    };
  }

  const users = await readLocalArray(USERS_FILE);
  const match = users.find((u) =>
    isEmail ? u.email === email : u.phoneNormalized === phoneNormalized
  );
  if (!match) return null;
  return {
    id: match.id,
    passwordHash: match.passwordHash,
    safeUser: toSafeUser(match),
  };
}

export async function markUserLoggedIn(loginRecord) {
  const now = new Date();
  if (isDbConnected() && loginRecord._doc) {
    loginRecord._doc.lastLoginAt = now;
    await loginRecord._doc.save();
    return loginRecord._doc.toSafeJSON();
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === loginRecord.id);
  if (idx !== -1) {
    users[idx].lastLoginAt = now.toISOString();
    users[idx].updatedAt = now.toISOString();
    await writeLocalArray(USERS_FILE, users);
    return toSafeUser(users[idx]);
  }
  return loginRecord.safeUser;
}

export async function findUserById(userId) {
  if (isDbConnected()) {
    const user = await User.findById(userId);
    return user ? user.toSafeJSON() : null;
  }

  const users = await readLocalArray(USERS_FILE);
  const match = users.find((u) => u.id === userId);
  return match ? toSafeUser(match) : null;
}

export async function updateUserProfile(userId, updates) {
  if (isDbConnected()) {
    const user = await User.findByIdAndUpdate(userId, updates, {
      new: true,
      runValidators: true,
    });
    return user ? user.toSafeJSON() : null;
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  if (
    updates.phoneNormalized &&
    users.some(
      (u, i) => i !== idx && u.phoneNormalized === updates.phoneNormalized
    )
  ) {
    const err = new Error('Duplicate phone');
    err.code = 11000;
    throw err;
  }

  users[idx] = {
    ...users[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await writeLocalArray(USERS_FILE, users);
  return toSafeUser(users[idx]);
}

export async function createOrderRecord({
  userId,
  orderNumber,
  items,
  totalAmount,
  shippingAddress,
  paymentMethod = 'Cash on Delivery',
  paymentStatus = 'Pending (COD)',
  gokwikCheckoutId = null,
  gokwikPaymentId = null,
}) {
  if (isDbConnected()) {
    const doc = await Order.create({
      userId,
      orderNumber,
      items,
      totalAmount,
      shippingAddress,
      paymentMethod,
      paymentStatus,
      gokwikCheckoutId,
      gokwikPaymentId,
      status: 'Confirmed',
    });
    return doc.toSafeJSON();
  }

  const orders = await readLocalArray(ORDERS_FILE);
  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    userId,
    orderNumber,
    items,
    totalAmount,
    status: 'Confirmed',
    paymentMethod,
    paymentStatus,
    gokwikCheckoutId,
    gokwikPaymentId,
    shopifyOrderId: null,
    shopifyOrderNumber: null,
    shippingAddress: shippingAddress || 'Standard Delivery',
    rating: null,
    review: '',
    reviewedAt: null,
    createdAt: now,
  };
  orders.unshift(record);
  await writeLocalArray(ORDERS_FILE, orders);
  return record;
}

export async function findUserContactById(userId) {
  if (isDbConnected()) {
    const doc = await User.findById(userId).select('fullName email phone').lean();
    return doc || null;
  }
  const users = await readLocalArray(USERS_FILE);
  const found = users.find((u) => u.id === userId);
  return found
    ? { fullName: found.fullName, email: found.email, phone: found.phone }
    : null;
}

export async function attachShopifyOrderIds(
  userId,
  orderId,
  { shopifyOrderId, shopifyOrderNumber }
) {
  if (isDbConnected()) {
    const doc = await Order.findOneAndUpdate(
      { _id: orderId, userId },
      { $set: { shopifyOrderId, shopifyOrderNumber } },
      { new: true }
    );
    return doc ? doc.toSafeJSON() : null;
  }

  const orders = await readLocalArray(ORDERS_FILE);
  const idx = orders.findIndex((o) => o.id === orderId && o.userId === userId);
  if (idx === -1) return null;
  orders[idx] = {
    ...orders[idx],
    shopifyOrderId,
    shopifyOrderNumber,
  };
  await writeLocalArray(ORDERS_FILE, orders);
  return orders[idx];
}

export async function findOrdersByUser(userId) {
  if (isDbConnected()) {
    const docs = await Order.find({ userId }).sort({ createdAt: -1 });
    return docs.map((d) => d.toSafeJSON());
  }

  const orders = await readLocalArray(ORDERS_FILE);
  return orders.filter((o) => o.userId === userId);
}

export async function findOrderById(userId, orderId) {
  if (isDbConnected()) {
    const doc = await Order.findOne({ _id: orderId, userId });
    return doc ? doc.toSafeJSON() : null;
  }

  const orders = await readLocalArray(ORDERS_FILE);
  return orders.find((o) => o.id === orderId && o.userId === userId) || null;
}

export async function saveOrderReviewRecord({ userId, orderId, rating, review }) {
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating))));
  const cleanReview = String(review || '').trim();
  const reviewedAt = new Date();

  if (isDbConnected()) {
    const existingOrder = await Order.findOne({ _id: orderId, userId });
    if (!existingOrder) return { found: false, alreadySaved: false, order: null };
    if (typeof existingOrder.rating === 'number' && existingOrder.rating >= 1) {
      return {
        found: true,
        alreadySaved: true,
        order: existingOrder.toSafeJSON(),
      };
    }

    const orderDoc = await Order.findOneAndUpdate(
      { _id: orderId, userId, rating: null },
      {
        $set: {
          rating: cleanRating,
          review: cleanReview,
          reviewedAt,
        },
      },
      { new: true, runValidators: true }
    );
    if (!orderDoc) {
      const latest = await Order.findOne({ _id: orderId, userId });
      return {
        found: Boolean(latest),
        alreadySaved: Boolean(latest),
        order: latest ? latest.toSafeJSON() : null,
      };
    }

    const userDoc = await User.findById(userId).select('fullName').lean();
    const userName = userDoc?.fullName || 'Verified Buyer';
    const orderJson = orderDoc.toSafeJSON();

    const productIds = [
      ...new Set((orderJson.items || []).map((item) => item.productId).filter(Boolean)),
    ];

    for (const productId of productIds) {
      await ProductReview.findOneAndUpdate(
        { orderId: orderJson.id, productId },
        {
          $setOnInsert: {
            userId,
            userName,
            orderId: orderJson.id,
            productId,
            rating: cleanRating,
            comment: cleanReview,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );

      const allReviews = await ProductReview.find({ productId }).select('rating').lean();
      if (allReviews.length > 0) {
        const avg =
          allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
          allReviews.length;
        await Product.updateOne(
          { id: productId },
          {
            $set: {
              rating: Math.round(avg * 10) / 10,
              reviewCount: allReviews.length,
            },
          }
        );
      }
    }

    return { found: true, alreadySaved: false, order: orderJson };
  }

  const orders = await readLocalArray(ORDERS_FILE);
  const idx = orders.findIndex((o) => o.id === orderId && o.userId === userId);
  if (idx === -1) return { found: false, alreadySaved: false, order: null };
  if (typeof orders[idx].rating === 'number' && orders[idx].rating >= 1) {
    return { found: true, alreadySaved: true, order: orders[idx] };
  }

  orders[idx] = {
    ...orders[idx],
    rating: cleanRating,
    review: cleanReview,
    reviewedAt: reviewedAt.toISOString(),
  };
  await writeLocalArray(ORDERS_FILE, orders);

  const users = await readLocalArray(USERS_FILE);
  const user = users.find((u) => u.id === userId);
  const userName = user?.fullName || 'Verified Buyer';

  const reviews = await readLocalArray(REVIEWS_FILE);
  const nowIso = reviewedAt.toISOString();
  const productIds = [
    ...new Set((orders[idx].items || []).map((item) => item.productId).filter(Boolean)),
  ];

  for (const productId of productIds) {
    const existingIdx = reviews.findIndex(
      (r) => r.orderId === orderId && r.productId === productId
    );
    if (existingIdx === -1) {
      reviews.unshift({
        id: crypto.randomUUID(),
        userId,
        userName,
        orderId,
        productId,
        rating: cleanRating,
        comment: cleanReview,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }
  await writeLocalArray(REVIEWS_FILE, reviews);

  return { found: true, alreadySaved: false, order: orders[idx] };
}

export async function findProductReviews(productId) {
  if (isDbConnected()) {
    const docs = await ProductReview.find({ productId }).sort({ updatedAt: -1 });
    const reviews = docs.map((d) => d.toSafeJSON());
    const reviewCount = reviews.length;
    const averageRating =
      reviewCount > 0
        ? Math.round(
            (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount) * 10
          ) / 10
        : null;
    return { reviews, reviewCount, averageRating };
  }

  const all = await readLocalArray(REVIEWS_FILE);
  const reviews = all
    .filter((r) => r.productId === productId)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Math.round(
          (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount) * 10
        ) / 10
      : null;
  return { reviews, reviewCount, averageRating };
}

export async function findUserByIdentifier({ isEmail, email, phoneNormalized }) {
  if (isDbConnected()) {
    const query = isEmail ? { email } : { phoneNormalized };
    const doc = await User.findOne(query).select(
      '+resetOtpHash +resetOtpExpiresAt +resetOtpAttempts'
    );
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      email: doc.email,
      phone: doc.phone,
      resetOtpHash: doc.resetOtpHash,
      resetOtpExpiresAt: doc.resetOtpExpiresAt,
      resetOtpAttempts: doc.resetOtpAttempts ?? 0,
      _doc: doc,
    };
  }

  const users = await readLocalArray(USERS_FILE);
  const match = users.find((u) =>
    isEmail ? u.email === email : u.phoneNormalized === phoneNormalized
  );
  if (!match) return null;
  return {
    id: match.id,
    email: match.email,
    phone: match.phone,
    resetOtpHash: match.resetOtpHash || null,
    resetOtpExpiresAt: match.resetOtpExpiresAt || null,
    resetOtpAttempts: match.resetOtpAttempts ?? 0,
  };
}

export async function savePasswordResetOtp(userId, { otpHash, expiresAt, attempts }) {
  if (isDbConnected()) {
    await User.findByIdAndUpdate(userId, {
      resetOtpHash: otpHash,
      resetOtpExpiresAt: expiresAt,
      resetOtpAttempts: attempts,
    });
    return;
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx !== -1) {
    users[idx].resetOtpHash = otpHash;
    users[idx].resetOtpExpiresAt = expiresAt.toISOString();
    users[idx].resetOtpAttempts = attempts;
    await writeLocalArray(USERS_FILE, users);
  }
}

export async function decrementResetOtpAttempts(userId, nextAttempts) {
  if (isDbConnected()) {
    await User.findByIdAndUpdate(
      userId,
      nextAttempts <= 0
        ? { resetOtpHash: null, resetOtpExpiresAt: null, resetOtpAttempts: 0 }
        : { resetOtpAttempts: nextAttempts }
    );
    return;
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx !== -1) {
    if (nextAttempts <= 0) {
      users[idx].resetOtpHash = null;
      users[idx].resetOtpExpiresAt = null;
      users[idx].resetOtpAttempts = 0;
    } else {
      users[idx].resetOtpAttempts = nextAttempts;
    }
    await writeLocalArray(USERS_FILE, users);
  }
}

export async function updateUserPassword(userId, passwordHash) {
  if (isDbConnected()) {
    const updated = await User.findByIdAndUpdate(
      userId,
      {
        passwordHash,
        resetOtpHash: null,
        resetOtpExpiresAt: null,
        resetOtpAttempts: 0,
      },
      { new: true }
    );
    return Boolean(updated);
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;

  users[idx].passwordHash = passwordHash;
  users[idx].resetOtpHash = null;
  users[idx].resetOtpExpiresAt = null;
  users[idx].resetOtpAttempts = 0;
  users[idx].updatedAt = new Date().toISOString();
  await writeLocalArray(USERS_FILE, users);
  return true;
}

export async function getUserData(userId) {
  if (isDbConnected()) {
    const user = await User.findById(userId).select('cart wishlistIds addresses').lean();
    if (!user) return null;
    return {
      cart: Array.isArray(user.cart) ? user.cart : [],
      wishlistIds: Array.isArray(user.wishlistIds) ? user.wishlistIds : [],
      addresses: Array.isArray(user.addresses) ? user.addresses : [],
    };
  }

  const users = await readLocalArray(USERS_FILE);
  const match = users.find((u) => u.id === userId);
  if (!match) return null;
  return {
    cart: Array.isArray(match.cart) ? match.cart : [],
    wishlistIds: Array.isArray(match.wishlistIds) ? match.wishlistIds : [],
    addresses: Array.isArray(match.addresses) ? match.addresses : [],
  };
}

export async function saveUserCart(userId, cartItems) {
  if (isDbConnected()) {
    const updated = await User.findByIdAndUpdate(
      userId,
      { cart: cartItems },
      { new: true }
    )
      .select('cart')
      .lean();
    if (!updated) return null;
    return Array.isArray(updated.cart) ? updated.cart : [];
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  users[idx].cart = cartItems;
  users[idx].updatedAt = new Date().toISOString();
  await writeLocalArray(USERS_FILE, users);
  return cartItems;
}

export async function saveUserWishlist(userId, wishlistIds) {
  if (isDbConnected()) {
    const updated = await User.findByIdAndUpdate(
      userId,
      { wishlistIds },
      { new: true }
    )
      .select('wishlistIds')
      .lean();
    if (!updated) return null;
    return Array.isArray(updated.wishlistIds) ? updated.wishlistIds : [];
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  users[idx].wishlistIds = wishlistIds;
  users[idx].updatedAt = new Date().toISOString();
  await writeLocalArray(USERS_FILE, users);
  return wishlistIds;
}

export async function saveUserAddresses(userId, addresses) {
  if (isDbConnected()) {
    const updated = await User.findByIdAndUpdate(
      userId,
      { addresses },
      { new: true }
    )
      .select('addresses')
      .lean();
    if (!updated) return null;
    return Array.isArray(updated.addresses) ? updated.addresses : [];
  }

  const users = await readLocalArray(USERS_FILE);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  users[idx].addresses = addresses;
  users[idx].updatedAt = new Date().toISOString();
  await writeLocalArray(USERS_FILE, users);
  return addresses;
}

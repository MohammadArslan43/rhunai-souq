import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import test from 'node:test';
import { createApp } from '../backend/app.js';
import { normalizePhone } from '../backend/controllers/authController.js';
import { resetFirebaseCertCache } from '../backend/services/firebaseAuthService.js';
import {
  mapShopifyProductToCatalog,
  resetShopifyTokenCache,
} from '../backend/services/shopifyService.js';

test('mapShopifyProductToCatalog falls back to MRP on Talbina and Golden Soap without compare_at_price', () => {
  const talbina = mapShopifyProductToCatalog({
    id: 123,
    handle: 'ruhani-talbina-chocolate-sunnah-healthy-nutritious-breakfast',
    title: 'Ruhani Talbina Chocolate',
    variants: [{ id: 456, price: '349.00', compare_at_price: null }],
    images: [],
  });
  assert.equal(talbina.price, 349);
  assert.equal(talbina.originalPrice, 436);

  const soap = mapShopifyProductToCatalog({
    id: 124,
    handle: 'ruhani-golden-soap-natural-care-pack-of-3',
    title: 'Ruhani Golden Soap',
    variants: [{ id: 457, price: '420.00', compare_at_price: null }],
    images: [],
  });
  assert.equal(soap.price, 420);
  assert.equal(soap.originalPrice, 525);
});

test('normalizePhone handles 10-digit and 0-prefixed numbers', () => {
  assert.equal(normalizePhone('9027247372'), '919027247372');
  assert.equal(normalizePhone('09027247372'), '919027247372');
  assert.equal(normalizePhone('+91 90272 47372'), '919027247372');
});

test('health, products, and Twilio Verify SMS OTP forgot-password flow work properly', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const originalFetch = globalThis.fetch;
  const origVerifySid = process.env.TWILIO_VERIFY_SERVICE_SID;
  const origSid = process.env.TWILIO_ACCOUNT_SID;
  const origTok = process.env.TWILIO_AUTH_TOKEN;
  const origGkMid = process.env.GOKWIK_MERCHANT_ID;
  const origGkAppId = process.env.GOKWIK_APP_ID;
  const origGkSecret = process.env.GOKWIK_APP_SECRET;
  const origShopifyDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const origShopifyClientId = process.env.SHOPIFY_CLIENT_ID;
  const origShopifyClientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const origShopifyToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;

  try {
    const health = await originalFetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const catalog = await originalFetch(`${base}/api/products`).then((r) => r.json());
    assert.equal(catalog.ok, true);
    assert.equal(catalog.products.length, 11);
    const ids = catalog.products.map((p) => p.id);
    assert.ok(ids.includes('talbina-kesar-pista'));
    assert.ok(ids.includes('talbina-chocolate'));
    assert.ok(ids.includes('talbina-milk-mawa'));
    assert.ok(ids.includes('talbina-strawberry'));
    assert.ok(ids.includes('ruhani-hair-care-combo'));
    assert.ok(ids.includes('ruhani-neem-comb'));
    assert.ok(ids.includes('ruhani-talbina-combo'));
    assert.ok(ids.includes('ruhani-hair-oil'));
    assert.ok(ids.includes('ruhani-golden-shampoo'));
    assert.ok(ids.includes('ruhani-golden-soap'));
    assert.ok(ids.includes('sunnahs-black-seeds-kalonji'));

    const signup = await originalFetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Reset Flow Test',
        email: 'reset-test@ruhanisouq.com',
        phone: '+91 98000 11223',
        password: 'OldPassword1!',
      }),
    });
    assert.equal(signup.status, 201);

    process.env.TWILIO_ACCOUNT_SID = 'AC_TEST';
    process.env.TWILIO_AUTH_TOKEN = 'AUTH_TEST';
    process.env.TWILIO_VERIFY_SERVICE_SID = 'VA_TEST';

    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target.includes('/Verifications')) {
        return new Response(JSON.stringify({ status: 'pending' }), { status: 201 });
      }
      if (target.includes('/VerificationCheck')) {
        const params = new URLSearchParams(init.body);
        const approved = params.get('Code') === '654321';
        return new Response(
          JSON.stringify({ status: approved ? 'approved' : 'pending' }),
          { status: 200 }
        );
      }
      return originalFetch(url, init);
    };

    const sendOtp = await originalFetch(
      `${base}/api/auth/forgot-password/send-otp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9800011223' }),
      }
    );
    const otpJson = await sendOtp.json();
    assert.equal(sendOtp.status, 200);
    assert.equal(otpJson.channel, 'sms');
    assert.equal(otpJson.devOtp, undefined);

    const wrongVerify = await originalFetch(
      `${base}/api/auth/forgot-password/verify-otp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9800011223', otp: '111111' }),
      }
    );
    assert.equal(wrongVerify.status, 401);

    const rightVerify = await originalFetch(
      `${base}/api/auth/forgot-password/verify-otp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '9800011223', otp: '654321' }),
      }
    );
    const verifyJson = await rightVerify.json();
    assert.equal(rightVerify.status, 200);
    assert.ok(verifyJson.resetToken);

    const reset = await originalFetch(`${base}/api/auth/forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resetToken: verifyJson.resetToken,
        newPassword: 'NewPassword2@',
      }),
    });
    assert.equal(reset.status, 200);

    const loginNew = await originalFetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'reset-test@ruhanisouq.com',
        password: 'NewPassword2@',
      }),
    });
    assert.equal(loginNew.status, 200);
    const loginJson = await loginNew.json();
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginJson.token}`,
    };

    const putCart = await originalFetch(`${base}/api/user-data/cart`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
      }),
    });
    assert.equal(putCart.status, 200);

    const putWish = await originalFetch(`${base}/api/user-data/wishlist`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        wishlistIds: ['ruhani-hair-oil', 'ruhani-neem-comb'],
      }),
    });
    assert.equal(putWish.status, 200);

    const putAddr = await originalFetch(`${base}/api/user-data/addresses`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        addresses: [
          {
            id: 'addr_1',
            label: 'Home',
            fullName: 'Reset Flow Test',
            phone: '+91 98000 11223',
            street: '12 Sunnah Street',
            city: 'Delhi',
            pincode: '110001',
            isDefault: true,
          },
        ],
      }),
    });
    assert.equal(putAddr.status, 200);

    const badAddr = await originalFetch(`${base}/api/user-data/addresses`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        addresses: [
          {
            id: 'addr_bad',
            label: 'Home',
            fullName: 'Incomplete User',
            phone: '',
            street: 'Street only',
            city: '',
            pincode: '',
          },
        ],
      }),
    });
    assert.equal(badAddr.status, 400);

    const userDataRes = await originalFetch(`${base}/api/user-data`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    const userData = await userDataRes.json();
    assert.equal(userDataRes.status, 200);
    assert.equal(userData.cart.length, 1);
    assert.equal(userData.cart[0].quantity, 2);
    assert.deepEqual(userData.wishlistIds, ['ruhani-hair-oil', 'ruhani-neem-comb']);
    assert.equal(userData.addresses.length, 1);
    assert.equal(userData.addresses[0].pincode, '110001');

    // Payment gateway unconfigured check -> GoKwik test mode
    delete process.env.GOKWIK_MERCHANT_ID;
    delete process.env.GOKWIK_APP_ID;
    delete process.env.GOKWIK_APP_SECRET;
    const cfgOff = await originalFetch(`${base}/api/payments/config`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    }).then((r) => r.json());
    assert.equal(cfgOff.provider, 'gokwik');
    assert.equal(cfgOff.configured, false);
    assert.equal(cfgOff.mode, 'test');

    const createTestMode = await originalFetch(`${base}/api/payments/create-order`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
      }),
    });
    const testOrder = await createTestMode.json();
    assert.equal(createTestMode.status, 200);
    assert.equal(testOrder.provider, 'gokwik');
    assert.equal(testOrder.mode, 'test');
    assert.ok(testOrder.checkoutId.startsWith('gk_chk_'));

    const verifyTestMode = await originalFetch(
      `${base}/api/payments/verify-and-create-order`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          checkoutId: testOrder.checkoutId,
          gokwikPaymentId: 'gk_pay_sandbox_1',
          signature: 'gk_test_sig_1',
          items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
          shippingAddress: '12 Sunnah Street, Delhi - 110001',
          paymentMethodLabel: 'GoKwik KwikPay (UPI)',
        }),
      }
    );
    const verifiedTest = await verifyTestMode.json();
    assert.equal(verifyTestMode.status, 201);
    assert.equal(verifiedTest.order.paymentStatus, 'Paid (GoKwik Test)');

    // Mock GoKwik API with live credentials
    process.env.GOKWIK_MERCHANT_ID = 'gk_mid_unit123';
    process.env.GOKWIK_APP_ID = 'gk_app_unit123';
    process.env.GOKWIK_APP_SECRET = 'gk_secret_unit456';
    globalThis.fetch = async (url) => {
      if (String(url).includes('gokwik.co')) {
        return new Response(
          JSON.stringify({ data: { checkout_id: 'gk_live_chk_999' } }),
          { status: 200 }
        );
      }
      return originalFetch(url);
    };

    const createGk = await originalFetch(`${base}/api/payments/create-order`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
      }),
    });
    const gkOrder = await createGk.json();
    assert.equal(createGk.status, 200);
    assert.equal(gkOrder.mode, 'live');
    assert.equal(gkOrder.checkoutId, 'gk_live_chk_999');
    assert.equal(gkOrder.amountRupees, 698);

    const badVerify = await originalFetch(
      `${base}/api/payments/verify-and-create-order`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          checkoutId: 'gk_live_chk_999',
          gokwikPaymentId: 'gk_pay_111',
          signature: 'invalid_sig',
          items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
          shippingAddress: '12 Sunnah Street, Delhi - 110001',
        }),
      }
    );
    assert.equal(badVerify.status, 400);

    const validSig = crypto
      .createHmac('sha256', 'gk_secret_unit456')
      .update('gk_live_chk_999|gk_pay_111')
      .digest('hex');

    const goodVerify = await originalFetch(
      `${base}/api/payments/verify-and-create-order`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          checkoutId: 'gk_live_chk_999',
          gokwikPaymentId: 'gk_pay_111',
          signature: validSig,
          items: [{ productId: 'talbina-kesar-pista', quantity: 2 }],
          shippingAddress: '12 Sunnah Street, Delhi - 110001',
          paymentMethodLabel: 'GoKwik Checkout',
        }),
      }
    );
    const verifiedOrder = await goodVerify.json();
    assert.equal(goodVerify.status, 201);
    assert.equal(verifiedOrder.order.paymentStatus, 'Paid');
    assert.equal(verifiedOrder.order.gokwikPaymentId, 'gk_pay_111');

    // Order rating & review validation + persistence
    const badReviewRes = await originalFetch(
      `${base}/api/orders/${verifiedOrder.order.id}/review`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ rating: 6, review: 'Invalid rating' }),
      }
    );
    assert.equal(badReviewRes.status, 400);

    const saveReviewRes = await originalFetch(
      `${base}/api/orders/${verifiedOrder.order.id}/review`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          rating: 5,
          review: 'Fresh packaging and fast delivery!',
        }),
      }
    );
    const savedReviewJson = await saveReviewRes.json();
    assert.equal(saveReviewRes.status, 200);
    assert.equal(savedReviewJson.order.rating, 5);
    assert.equal(
      savedReviewJson.order.review,
      'Fresh packaging and fast delivery!'
    );
    assert.ok(savedReviewJson.order.reviewedAt);

    const fetchedOrderRes = await originalFetch(
      `${base}/api/orders/${verifiedOrder.order.id}`,
      { headers: authHeaders }
    );
    const fetchedOrderJson = await fetchedOrderRes.json();
    assert.equal(fetchedOrderRes.status, 200);
    assert.equal(fetchedOrderJson.order.rating, 5);
    assert.equal(
      fetchedOrderJson.order.review,
      'Fresh packaging and fast delivery!'
    );

    const productReviewsRes = await originalFetch(
      `${base}/api/products/talbina-kesar-pista/reviews`
    );
    const productReviewsJson = await productReviewsRes.json();
    assert.equal(productReviewsRes.status, 200);
    assert.equal(productReviewsJson.reviewCount, 1);
    assert.equal(productReviewsJson.averageRating, 5);
    assert.equal(
      productReviewsJson.reviews[0].comment,
      'Fresh packaging and fast delivery!'
    );

    // Submitting a second review for the same order is blocked so saved review remains permanent
    const secondReviewRes = await originalFetch(
      `${base}/api/orders/${verifiedOrder.order.id}/review`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          rating: 1,
          review: 'Trying to overwrite',
        }),
      }
    );
    assert.equal(secondReviewRes.status, 409);
    const secondReviewJson = await secondReviewRes.json();
    assert.equal(secondReviewJson.order.rating, 5);
    assert.equal(
      secondReviewJson.order.review,
      'Fresh packaging and fast delivery!'
    );

    // Reseller panel lifecycle: dashboard -> register -> order -> status -> payout
    const preResellerDash = await originalFetch(`${base}/api/reseller/dashboard`, {
      headers: authHeaders,
    });
    const preResellerJson = await preResellerDash.json();
    assert.equal(preResellerDash.status, 200);
    assert.equal(preResellerJson.registered, false);
    assert.ok(preResellerJson.catalog.length > 0);
    assert.ok(preResellerJson.catalog[0].wholesalePrice < preResellerJson.catalog[0].price);

    const registerRes = await originalFetch(`${base}/api/reseller/register`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        businessName: 'Noor Sunnah Mart',
        phone: '9876543210',
        city: 'Delhi',
        upiId: 'noor@okaxis',
        defaultMarginPercent: 25,
      }),
    });
    const registerJson = await registerRes.json();
    assert.equal(registerRes.status, 201);
    assert.equal(registerJson.reseller.businessName, 'Noor Sunnah Mart');
    assert.ok(registerJson.reseller.referralCode.startsWith('NOO-'));

    const badResellerOrder = await originalFetch(`${base}/api/reseller/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        customerName: 'Ayesha',
        customerPhone: '9988776655',
        shippingAddress: '45 Jama Masjid Road, Delhi 110006',
        items: [{ productId: 'talbina-kesar-pista', quantity: 1, sellingPrice: 100 }],
      }),
    });
    assert.equal(badResellerOrder.status, 400);

    // Meesho-style Reseller orders have NO ₹5,000 minimum: 17 units OR even 2 units work cleanly!
    const smallResellerOrder = await originalFetch(
      `${base}/api/reseller/orders`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          customerName: 'Fatima',
          customerPhone: '9876501234',
          shippingAddress: '12 Noor Nagar, Delhi 110025',
          paymentMethod: 'Cash on Delivery (Customer)',
          items: [{ productId: 'talbina-kesar-pista', quantity: 1, sellingPrice: 399 }],
        }),
      }
    );
    const smallResellerJson = await smallResellerOrder.json();
    assert.equal(smallResellerOrder.status, 201);
    assert.equal(smallResellerJson.order.baseTotal, 297);
    assert.equal(smallResellerJson.order.shipping, 60);
    assert.equal(smallResellerJson.order.profitAmount, 102);

    // Cancel that small order so upcomingMargin resets cleanly before full lifecycle test
    await originalFetch(
      `${base}/api/reseller/orders/${smallResellerJson.order.id}/status`,
      {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'Cancelled' }),
      }
    );

    // talbina-kesar-pista price=349 -> wholesale=297. 17 units => baseTotal=5049, selling 399 => customerTotal=6783, profit=1734
    const goodResellerOrder = await originalFetch(`${base}/api/reseller/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        customerName: 'Ayesha',
        customerPhone: '9988776655',
        shippingAddress: '45 Jama Masjid Road, Delhi 110006',
        paymentMethod: 'Cash on Delivery (Customer)',
        items: [{ productId: 'talbina-kesar-pista', quantity: 17, sellingPrice: 399 }],
      }),
    });
    const goodResellerOrderJson = await goodResellerOrder.json();
    assert.equal(goodResellerOrder.status, 201);
    assert.equal(goodResellerOrderJson.order.baseTotal, 5049);
    assert.equal(goodResellerOrderJson.order.profitAmount, 1734);
    assert.equal(goodResellerOrderJson.order.customerTotal, 6783);
    assert.equal(goodResellerOrderJson.order.payoutStatus, 'Upcoming');
    assert.equal(goodResellerOrderJson.reseller.upcomingMargin, 1734);
    assert.equal(goodResellerOrderJson.reseller.pendingPayout, 0);

    const deliverRes = await originalFetch(
      `${base}/api/reseller/orders/${goodResellerOrderJson.order.id}/status`,
      {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'Delivered' }),
      }
    );
    const deliverJson = await deliverRes.json();
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverJson.order.status, 'Delivered');
    assert.equal(deliverJson.order.payoutStatus, 'In Return Window');
    assert.ok(deliverJson.order.returnWindowEndsAt);
    assert.equal(deliverJson.reseller.returnLockedMargin, 1734);
    assert.equal(deliverJson.reseller.upcomingMargin, 0);

    // Withdraw is blocked while still inside 7-day return window
    const lockedPayoutRes = await originalFetch(`${base}/api/reseller/payouts`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ upiId: 'noor@okaxis', amount: 1500 }),
    });
    assert.equal(lockedPayoutRes.status, 400);

    // Complete 7-day return window -> margin becomes Eligible & withdrawable
    const unlockRes = await originalFetch(
      `${base}/api/reseller/orders/${goodResellerOrderJson.order.id}/release-margin`,
      {
        method: 'POST',
        headers: authHeaders,
      }
    );
    const unlockJson = await unlockRes.json();
    assert.equal(unlockRes.status, 200);
    assert.equal(unlockJson.order.payoutStatus, 'Eligible');
    assert.equal(unlockJson.reseller.returnLockedMargin, 0);
    assert.equal(unlockJson.reseller.pendingPayout, 1734);

    // Save Bank & UPI details and withdraw via Bank Transfer
    const bankSaveRes = await originalFetch(`${base}/api/reseller/bank-details`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        upiId: 'noor@okaxis',
        bankAccountName: 'Noor Sunnah Mart',
        bankAccountNumber: '1234567890',
        ifscCode: 'SBIN0001234',
      }),
    });
    const bankSaveJson = await bankSaveRes.json();
    assert.equal(bankSaveRes.status, 200);
    assert.equal(bankSaveJson.reseller.ifscCode, 'SBIN0001234');

    const payoutRes = await originalFetch(`${base}/api/reseller/payouts`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ payoutMethod: 'Bank Transfer', amount: 1500 }),
    });
    const payoutJson = await payoutRes.json();
    assert.equal(payoutRes.status, 201);
    assert.equal(payoutJson.payout.amount, 1500);
    assert.equal(payoutJson.payout.payoutMethod, 'Bank Transfer');
    assert.equal(payoutJson.payout.destination, 'A/C ****7890 (SBIN0001234)');
    assert.equal(payoutJson.reseller.pendingPayout, 234);
    assert.equal(payoutJson.reseller.paidOutAmount, 1500);

    const overPayoutRes = await originalFetch(`${base}/api/reseller/payouts`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ upiId: 'noor@okaxis', amount: 500 }),
    });
    assert.equal(overPayoutRes.status, 400);

    // Cancelled reseller order forfeits upcoming margin cleanly
    const secondResellerOrder = await originalFetch(
      `${base}/api/reseller/orders`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          customerName: 'Zoya',
          customerPhone: '9811223344',
          shippingAddress: '10 Chandni Chowk, Delhi 110006',
          items: [{ productId: 'talbina-kesar-pista', quantity: 17, sellingPrice: 399 }],
        }),
      }
    );
    const secondResellerJson = await secondResellerOrder.json();
    assert.equal(secondResellerOrder.status, 201);
    assert.equal(secondResellerJson.reseller.upcomingMargin, 1734);

    const cancelOrderRes = await originalFetch(
      `${base}/api/reseller/orders/${secondResellerJson.order.id}/status`,
      {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'Cancelled' }),
      }
    );
    const cancelOrderJson = await cancelOrderRes.json();
    assert.equal(cancelOrderRes.status, 200);
    assert.equal(cancelOrderJson.order.status, 'Cancelled');
    assert.equal(cancelOrderJson.order.payoutStatus, 'Forfeited');
    assert.equal(cancelOrderJson.reseller.upcomingMargin, 0);
    assert.equal(cancelOrderJson.reseller.cancelledOrders, 2);

    // Distributor panel lifecycle: dashboard -> register -> min ₹5,000 enforcement -> order -> status
    const preDistDash = await originalFetch(`${base}/api/distributor/dashboard`, {
      headers: authHeaders,
    });
    const preDistJson = await preDistDash.json();
    assert.equal(preDistDash.status, 200);
    assert.equal(preDistJson.registered, false);
    assert.equal(preDistJson.minOrderAmount, 5000);
    assert.ok(preDistJson.catalog[0].distributorPrice < preDistJson.catalog[0].retailPrice);

    const regDistRes = await originalFetch(`${base}/api/distributor/register`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        companyName: 'Al-Barakah Distributors',
        contactPerson: 'Arshlan Khan',
        phone: '9876543210',
        city: 'Delhi',
        state: 'Delhi',
        territory: 'North Delhi',
        gstNumber: '07abcde1234f1z5',
      }),
    });
    const regDistJson = await regDistRes.json();
    assert.equal(regDistRes.status, 201);
    assert.equal(regDistJson.distributor.companyName, 'Al-Barakah Distributors');
    assert.equal(regDistJson.distributor.minOrderAmount, 5000);
    assert.ok(regDistJson.distributor.distributorCode.startsWith('DST-'));

    // talbina-kesar-pista price=349 -> 30% off distributorPrice = 244. 10 units = 2440 < 5000 -> rejected
    const underMinDistOrder = await originalFetch(`${base}/api/distributor/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        deliveryAddress: 'Plot 14, Okhla Industrial Area, New Delhi 110020',
        paymentMethod: 'Bank Transfer / NEFT',
        items: [{ productId: 'talbina-kesar-pista', quantity: 10 }],
      }),
    });
    assert.equal(underMinDistOrder.status, 400);

    // 21 units * 244 = 5124 >= 5000. Retail value = 21 * 349 = 7329, margin = 2205
    const goodDistOrder = await originalFetch(`${base}/api/distributor/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        deliveryAddress: 'Plot 14, Okhla Industrial Area, New Delhi 110020',
        paymentMethod: 'Bank Transfer / NEFT',
        items: [{ productId: 'talbina-kesar-pista', quantity: 21 }],
      }),
    });
    const goodDistJson = await goodDistOrder.json();
    assert.equal(goodDistOrder.status, 201);
    assert.equal(goodDistJson.order.subtotal, 5124);
    assert.equal(goodDistJson.order.totalAmount, 5124);
    assert.equal(goodDistJson.order.estimatedRetailValue, 7329);
    assert.equal(goodDistJson.order.estimatedMargin, 2205);
    assert.equal(goodDistJson.distributor.totalOrders, 1);

    const distDeliverRes = await originalFetch(
      `${base}/api/distributor/orders/${goodDistJson.order.id}/status`,
      {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: 'Delivered' }),
      }
    );
    const distDeliverJson = await distDeliverRes.json();
    assert.equal(distDeliverRes.status, 200);
    assert.equal(distDeliverJson.order.status, 'Delivered');
    assert.equal(distDeliverJson.order.paymentStatus, 'Verified');

    // Shopify integration: unconfigured status + mocked Dev Dashboard client_credentials flow
    delete process.env.SHOPIFY_STORE_DOMAIN;
    delete process.env.SHOPIFY_CLIENT_ID;
    delete process.env.SHOPIFY_CLIENT_SECRET;
    delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    resetShopifyTokenCache();

    const unconfShopify = await originalFetch(`${base}/api/shopify/status`, {
      headers: authHeaders,
    });
    const unconfShopifyJson = await unconfShopify.json();
    assert.equal(unconfShopify.status, 200);
    assert.equal(unconfShopifyJson.configured, false);

    process.env.SHOPIFY_STORE_DOMAIN = 'ruhani-demo.myshopify.com';
    process.env.SHOPIFY_CLIENT_ID = 'sh_client_123';
    process.env.SHOPIFY_CLIENT_SECRET = 'sh_secret_456';
    resetShopifyTokenCache();

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes('/admin/oauth/access_token')) {
        return new Response(
          JSON.stringify({ access_token: 'sh_oauth_tok_789', expires_in: 3600 }),
          { status: 200 }
        );
      }
      if (target.includes('/shop.json')) {
        return new Response(
          JSON.stringify({
            shop: { name: 'Ruhani Souq Store', domain: 'ruhani-demo.myshopify.com' },
          }),
          { status: 200 }
        );
      }
      if (target.includes('/products.json')) {
        return new Response(
          JSON.stringify({
            products: [
              {
                id: 987654321,
                handle: 'talbina-kesar-pista',
                title: 'Ruhani Talbina — Kesar Pista',
                product_type: 'Talbina Flavours',
                tags: 'Bestseller',
                variants: [{ id: 11223344, price: '349.00', compare_at_price: '436.00' }],
                images: [
                  { src: 'https://cdn.shopify.com/demo-talbina-1.jpg' },
                  { src: 'https://cdn.shopify.com/demo-talbina-2.jpg' },
                  { src: 'https://cdn.shopify.com/demo-talbina-3.jpg' },
                  { src: 'https://cdn.shopify.com/demo-talbina-4.jpg' },
                  { src: 'https://cdn.shopify.com/demo-talbina-5.jpg' },
                  { src: 'https://cdn.shopify.com/demo-talbina-6.jpg' },
                ],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (target.includes('/orders.json')) {
        return new Response(
          JSON.stringify({
            order: { id: 5566778899, name: '#1009', order_number: 1009 },
          }),
          { status: 201 }
        );
      }
      return originalFetch(url);
    };

    const verifiedShopify = await originalFetch(
      `${base}/api/shopify/status?verify=1`,
      { headers: authHeaders }
    );
    const verifiedShopifyJson = await verifiedShopify.json();
    assert.equal(verifiedShopify.status, 200);
    assert.equal(verifiedShopifyJson.configured, true);
    assert.equal(verifiedShopifyJson.mode, 'client_credentials');
    assert.equal(verifiedShopifyJson.connectedShop.name, 'Ruhani Souq Store');

    const syncShopifyRes = await originalFetch(`${base}/api/shopify/sync`, {
      method: 'POST',
      headers: authHeaders,
    });
    const syncShopifyJson = await syncShopifyRes.json();
    assert.equal(syncShopifyRes.status, 200);
    assert.equal(syncShopifyJson.syncedCount, 1);
    assert.equal(syncShopifyJson.products[0].images.length, 5);
    assert.equal(
      syncShopifyJson.products[0].images[4],
      'https://cdn.shopify.com/demo-talbina-5.jpg'
    );

    const shopifyCodOrder = await originalFetch(`${base}/api/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        items: [{ productId: 'talbina-kesar-pista', quantity: 1 }],
        shippingAddress: '12 Sunnah Street, Delhi - 110001',
        paymentMethod: 'Cash on Delivery',
      }),
    });
    const shopifyCodJson = await shopifyCodOrder.json();
    assert.equal(shopifyCodOrder.status, 201);
    assert.equal(shopifyCodJson.order.shopifyOrderId, '5566778899');
    assert.equal(shopifyCodJson.order.shopifyOrderNumber, '#1009');
  } finally {
    globalThis.fetch = originalFetch;
    if (origVerifySid === undefined) delete process.env.TWILIO_VERIFY_SERVICE_SID;
    else process.env.TWILIO_VERIFY_SERVICE_SID = origVerifySid;
    if (origSid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
    else process.env.TWILIO_ACCOUNT_SID = origSid;
    if (origTok === undefined) delete process.env.TWILIO_AUTH_TOKEN;
    else process.env.TWILIO_AUTH_TOKEN = origTok;
    if (origGkMid === undefined) delete process.env.GOKWIK_MERCHANT_ID;
    else process.env.GOKWIK_MERCHANT_ID = origGkMid;
    if (origGkAppId === undefined) delete process.env.GOKWIK_APP_ID;
    else process.env.GOKWIK_APP_ID = origGkAppId;
    if (origGkSecret === undefined) delete process.env.GOKWIK_APP_SECRET;
    else process.env.GOKWIK_APP_SECRET = origGkSecret;
    if (origShopifyDomain === undefined) delete process.env.SHOPIFY_STORE_DOMAIN;
    else process.env.SHOPIFY_STORE_DOMAIN = origShopifyDomain;
    if (origShopifyClientId === undefined) delete process.env.SHOPIFY_CLIENT_ID;
    else process.env.SHOPIFY_CLIENT_ID = origShopifyClientId;
    if (origShopifyClientSecret === undefined) delete process.env.SHOPIFY_CLIENT_SECRET;
    else process.env.SHOPIFY_CLIENT_SECRET = origShopifyClientSecret;
    if (origShopifyToken === undefined) delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    else process.env.SHOPIFY_ADMIN_ACCESS_TOKEN = origShopifyToken;
    resetShopifyTokenCache();
    server.close();
    await fs.rm('backend/data', { recursive: true, force: true });
  }
});

test('POST /api/auth/firebase verifies RS256 Firebase ID token and syncs user', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const originalFetch = globalThis.fetch;
  const origProjectId = process.env.FIREBASE_PROJECT_ID;

  try {
    await fs.rm('backend/data', { recursive: true, force: true });
    process.env.FIREBASE_PROJECT_ID = 'ruhanisouq-test';
    resetFirebaseCertCache();

    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const b64Url = (input) =>
      Buffer.from(typeof input === 'string' ? input : JSON.stringify(input))
        .toString('base64url');
    const nowSec = Math.floor(Date.now() / 1000);
    const signingInput = `${b64Url({
      alg: 'RS256',
      kid: 'test-firebase-kid',
      typ: 'JWT',
    })}.${b64Url({
      iss: 'https://securetoken.google.com/ruhanisouq-test',
      aud: 'ruhanisouq-test',
      sub: 'firebase-uid-12345',
      email: 'firebase.buyer@example.com',
      email_verified: true,
      name: 'Bilal Firebase',
      iat: nowSec - 10,
      exp: nowSec + 3600,
    })}`;
    const signature = crypto
      .createSign('RSA-SHA256')
      .update(signingInput)
      .sign(privateKey, 'base64url');
    const idToken = `${signingInput}.${signature}`;

    globalThis.fetch = async (url, options) => {
      if (String(url).includes('securetoken@system.gserviceaccount.com')) {
        return new Response(
          JSON.stringify({ 'test-firebase-kid': publicKey }),
          {
            status: 200,
            headers: { 'cache-control': 'public, max-age=3600' },
          }
        );
      }
      return originalFetch(url, options);
    };

    const res = await originalFetch(`${base}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken,
        fullName: 'Bilal Firebase',
        phone: '+91 98111 22334',
      }),
    });
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.ok(json.token);
    assert.equal(json.user.email, 'firebase.buyer@example.com');
    assert.equal(json.user.fullName, 'Bilal Firebase');

    const meRes = await originalFetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${json.token}` },
    });
    const meJson = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meJson.user.id, json.user.id);

    const badRes = await originalFetch(`${base}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'invalid.jwt.token' }),
    });
    assert.equal(badRes.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
    if (origProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = origProjectId;
    resetFirebaseCertCache();
    server.close();
    await fs.rm('backend/data', { recursive: true, force: true });
  }
});

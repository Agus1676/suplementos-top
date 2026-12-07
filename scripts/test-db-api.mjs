import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load .env.local
const envPath = path.join(rootDir, '.env.local');
if (fs.existsSync(envPath)) {
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

import storeHandler from '../api/store.js';
import adminAuthHandler from '../api/admin-auth.js';
import adminHandler from '../api/admin.js';
import ordersHandler from '../api/orders.js';
import { getSql } from '../api/_lib/db.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
    end() { return this; },
  };
  return res;
}

async function runTests() {
  // 1. GET /api/store
  const rStore = createMockRes();
  await storeHandler({ method: 'GET', headers: {}, query: {} }, rStore);
  if (rStore.statusCode !== 200 || !rStore.body?.configured || rStore.body.products.length < 30) {
    throw new Error(`GET /api/store failed: ${rStore.statusCode}`);
  }
  console.log(`✓ GET /api/store -> 200 (${rStore.body.products.length} products, ${rStore.body.categories.length} categories, settings=${rStore.body.settings?.storeName})`);

  // 2. POST /api/admin-auth (wrong PIN -> 401)
  const rBadAuth = createMockRes();
  await adminAuthHandler({ method: 'POST', headers: {}, body: { pin: 'wrong-pin' } }, rBadAuth);
  if (rBadAuth.statusCode !== 401) throw new Error(`Expected 401 on wrong PIN, got ${rBadAuth.statusCode}`);
  console.log('✓ POST /api/admin-auth (wrong PIN) -> 401');

  // 3. POST /api/admin-auth (correct PIN -> 200 + token)
  const rGoodAuth = createMockRes();
  await adminAuthHandler({ method: 'POST', headers: {}, body: { pin: 'suplementos2026' } }, rGoodAuth);
  if (rGoodAuth.statusCode !== 200 || !rGoodAuth.body?.token) throw new Error('Expected 200 + token on valid PIN');
  const token = rGoodAuth.body.token;
  console.log('✓ POST /api/admin-auth (valid PIN) -> 200 + signed HMAC token');

  // 4. GET /api/admin without token -> 401
  const rNoAuth = createMockRes();
  await adminHandler({ method: 'GET', headers: {} }, rNoAuth);
  if (rNoAuth.statusCode !== 401) throw new Error(`Expected 401 without token, got ${rNoAuth.statusCode}`);
  console.log('✓ GET /api/admin (no token) -> 401');

  // 5. GET /api/admin with token -> 200
  const rAdmin = createMockRes();
  await adminHandler({ method: 'GET', headers: { authorization: `Bearer ${token}` } }, rAdmin);
  if (rAdmin.statusCode !== 200 || !rAdmin.body?.ok) throw new Error('GET /api/admin failed');
  console.log(`✓ GET /api/admin (authenticated) -> 200 (${rAdmin.body.products.length} products, ${rAdmin.body.orders.length} orders)`);

  // 6. POST /api/orders -> atomic stock decrement + GET /api/orders lookup + cleanup
  const sampleProduct = rStore.body.products[0];
  const sampleVariant = sampleProduct.variants[0];
  const initialStock = sampleVariant.stock;
  const testOrderNum = `ST-TEST-${Date.now().toString().slice(-5)}`;
  const testOrderId = `ord-test-${Date.now()}`;

  const rCreateOrder = createMockRes();
  await ordersHandler(
    {
      method: 'POST',
      headers: {},
      body: {
        order: {
          id: testOrderId,
          orderNumber: testOrderNum,
          customerName: 'Test Verificación',
          customerEmail: 'test@suplementostop.com',
          customerPhone: '1165652990',
          customerDni: '30111222',
          deliveryMethod: 'pickup',
          items: [
            {
              id: `${testOrderId}-i1`,
              orderId: testOrderId,
              productId: sampleProduct.id,
              productName: sampleProduct.name,
              variantId: sampleVariant.id,
              variantTitle: sampleVariant.title,
              sku: sampleVariant.sku,
              unitPriceInCents: sampleVariant.priceInCents,
              quantity: 1,
              totalPriceInCents: sampleVariant.priceInCents,
            },
          ],
          subtotalInCents: sampleVariant.priceInCents,
          shippingFeeInCents: 0,
          discountInCents: 0,
          totalInCents: sampleVariant.priceInCents,
          paymentStatus: 'pending',
          fulfillmentStatus: 'unfulfilled',
          paymentMethod: 'Transferencia Bancaria',
        },
      },
    },
    rCreateOrder
  );
  if (rCreateOrder.statusCode !== 201 || !rCreateOrder.body?.ok) {
    throw new Error(`POST /api/orders failed: ${rCreateOrder.statusCode} ${JSON.stringify(rCreateOrder.body)}`);
  }

  // Verify GET /api/orders tracking
  const rTrack = createMockRes();
  await ordersHandler({ method: 'GET', headers: {}, query: { orderNumber: testOrderNum } }, rTrack);
  if (rTrack.statusCode !== 200 || rTrack.body?.order?.orderNumber !== testOrderNum) {
    throw new Error('GET /api/orders tracking lookup failed');
  }

  // Verify stock decremented atomically by 1
  const sql = getSql();
  const afterStockRows = await sql`SELECT stock FROM product_variants WHERE id = ${sampleVariant.id}`;
  const afterStock = Number(afterStockRows[0].stock);
  if (afterStock !== Math.max(0, initialStock - 1)) {
    throw new Error(`Expected stock ${initialStock - 1}, got ${afterStock}`);
  }
  console.log(`✓ POST & GET /api/orders -> 201 + tracking OK + atomic stock (${initialStock} -> ${afterStock})`);

  // Clean up test order & restore stock cleanly
  await sql`DELETE FROM orders WHERE id = ${testOrderId}`;
  await sql`DELETE FROM stock_movements WHERE reference_id = ${testOrderNum}`;
  await sql`UPDATE product_variants SET stock = ${initialStock} WHERE id = ${sampleVariant.id}`;
  console.log('✓ Cleaned up test order & restored variant stock');
  console.log('\n🎉 ALL LIVE NEON POSTGRES API TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ TEST FAILED:', err);
  process.exit(1);
});

import crypto from 'node:crypto';
import { neon, Pool } from '@neondatabase/serverless';

export function getDatabaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
}

export function isDbConfigured() {
  return Boolean(getDatabaseUrl());
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return neon(url);
}

export function createPool() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return new Pool({ connectionString: url });
}

// ============================================================================
// CORS HELPER
// ============================================================================
export function applyCors(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = req.headers.origin || '';
  const allowedOrigins = [
    'https://suplementos-top.vercel.app',
    'http://localhost:3010',
    'http://localhost:3000',
    'http://localhost:5173',
  ];

  if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://suplementos-top.vercel.app');
  }

  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

// ============================================================================
// ADMIN AUTH (HMAC-SHA256 stateless token, timing-safe PIN check)
// ============================================================================
function getAdminPin() {
  return process.env.ADMIN_PIN || 'suplementos2026';
}

function getSigningSecret() {
  return process.env.ADMIN_SESSION_SECRET || getDatabaseUrl() || 'suplementos-top-fallback-secret';
}

export function verifyPin(candidate) {
  if (typeof candidate !== 'string' || !candidate) return false;
  const expected = getAdminPin();
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signAdminToken() {
  const payload = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.role !== 'admin') return false;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractBearerToken(req) {
  const auth = req.headers.authorization || req.headers.Authorization || '';
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export function requireAdmin(req, res) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Sesión administrativa inválida o expirada. Volvé a iniciar sesión.' });
    return false;
  }
  return true;
}

// ============================================================================
// ROW MAPPERS (Postgres snake_case -> Frontend camelCase)
// ============================================================================
export function mapSettingsRow(row) {
  if (!row) return null;
  return {
    storeName: row.store_name,
    legalName: row.legal_name,
    supportPhone: row.support_phone,
    supportEmail: row.support_email,
    instagram: row.instagram,
    instagramHandle: row.instagram_handle || '@suplementos_topp',
    instagramReelUrls: Array.isArray(row.instagram_reel_urls) ? row.instagram_reel_urls : [],
    googleReviewsUrl: row.google_reviews_url || '',
    googleWriteReviewUrl: row.google_write_review_url || 'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top#lkt=LocalPoiReviews',
    googleRating: row.google_rating || '5.0',
    googleReviews: Array.isArray(row.google_reviews) ? row.google_reviews : [],
    hoursDescription: row.hours_description,
    pickupAddress: row.pickup_address,
    dispatchAddress: row.dispatch_address,
    freeShippingThresholdInCents: Number(row.free_shipping_threshold_in_cents ?? 0),
    flatShippingRateInCents: Number(row.flat_shipping_rate_in_cents ?? 500000),
    shippingRates: row.shipping_rates || {
      cabaInCents: 500000,
      gba1InCents: 670000,
      gba2InCents: 870000,
      gba3InCents: 970000,
      interiorInCents: 990000,
    },
    transferDiscountPercent: Number(row.transfer_discount_percent ?? 10),
    bankAlias: row.bank_alias || 'Suplementos.top',
    bankCvu: row.bank_cvu || '0000076500000020117357',
    bankHolder: row.bank_holder || 'Camila Cettour',
  };
}

export function mapCategoryRow(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || undefined,
    imageUrl: row.image_url || undefined,
    sortOrder: Number(row.sort_order ?? 0),
  };
}

export function mapProductsWithRelations(productRows, imageRows, variantRows, categoriesMap) {
  const imagesByProduct = new Map();
  for (const img of imageRows) {
    if (!imagesByProduct.has(img.product_id)) imagesByProduct.set(img.product_id, []);
    imagesByProduct.get(img.product_id).push({
      id: img.id,
      url: img.url,
      altText: img.alt_text || '',
      sortOrder: Number(img.sort_order ?? 0),
    });
  }

  const variantsByProduct = new Map();
  for (const v of variantRows) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      title: v.title,
      flavor: v.flavor || undefined,
      size: v.size || undefined,
      priceInCents: Number(v.price_in_cents),
      compareAtPriceInCents: v.compare_at_price_in_cents != null ? Number(v.compare_at_price_in_cents) : undefined,
      stock: Number(v.stock ?? 0),
      weightGrams: v.weight_grams != null ? Number(v.weight_grams) : undefined,
      isDefault: Boolean(v.is_default),
    });
  }

  return productRows.map((p) => {
    const category = categoriesMap.get(p.category_id) || {
      id: p.category_id,
      name: 'Suplementos',
      slug: 'suplementos',
      sortOrder: 99,
    };
    const variants = variantsByProduct.get(p.id) || [];
    const basePriceInCents =
      variants.length > 0
        ? Math.min(...variants.map((v) => v.priceInCents))
        : Number(p.base_price_in_cents);

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      tagline: p.tagline || '',
      description: p.description || '',
      brand: p.brand || 'Star Nutrition',
      category,
      categoryId: p.category_id,
      status: p.status,
      images: imagesByProduct.get(p.id) || [],
      variants,
      basePriceInCents,
      compareAtPriceInCents: p.compare_at_price_in_cents != null ? Number(p.compare_at_price_in_cents) : undefined,
      isFeatured: Boolean(p.is_featured),
      isNewArrival: Boolean(p.is_new_arrival),
      isBestSeller: Boolean(p.is_best_seller),
      rating: Number(p.rating ?? 5),
      reviewCount: Number(p.review_count ?? 0),
      servingInfo: p.serving_info || undefined,
      nutritionalHighlights: Array.isArray(p.nutritional_highlights) ? p.nutritional_highlights : [],
      nutritionalTable: Array.isArray(p.nutritional_table) ? p.nutritional_table : [],
      howToUse: p.how_to_use || undefined,
      ingredients: p.ingredients || undefined,
    };
  });
}

export function mapOrdersWithItems(orderRows, itemRows) {
  const itemsByOrder = new Map();
  for (const item of itemRows) {
    if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
    itemsByOrder.get(item.order_id).push({
      id: item.id,
      orderId: item.order_id,
      productId: item.product_id,
      productName: item.product_name,
      variantId: item.variant_id,
      variantTitle: item.variant_title,
      sku: item.sku || '',
      unitPriceInCents: Number(item.unit_price_in_cents),
      quantity: Number(item.quantity),
      totalPriceInCents: Number(item.total_price_in_cents),
    });
  }

  return orderRows.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    createdAt: o.created_at instanceof Date ? o.created_at.toISOString() : String(o.created_at),
    customerName: o.customer_name,
    customerEmail: o.customer_email,
    customerPhone: o.customer_phone,
    customerDni: o.customer_dni,
    deliveryMethod: o.delivery_method,
    shippingAddress: o.shipping_address || undefined,
    items: itemsByOrder.get(o.id) || [],
    subtotalInCents: Number(o.subtotal_in_cents),
    shippingFeeInCents: Number(o.shipping_fee_in_cents),
    discountInCents: Number(o.discount_in_cents),
    totalInCents: Number(o.total_in_cents),
    paymentStatus: o.payment_status,
    fulfillmentStatus: o.fulfillment_status,
    paymentMethod: o.payment_method || undefined,
    mercadopagoPaymentId: o.mercadopago_payment_id || undefined,
    trackingNumber: o.tracking_number || undefined,
    shippingCarrier: o.shipping_carrier || undefined,
  }));
}

export async function fetchStorefrontPayload(sql, { includeAllStatuses = false } = {}) {
  const [settingsRows, categoryRows, productRows, imageRows, variantRows] = await Promise.all([
    sql`SELECT * FROM store_settings WHERE id = 'default' LIMIT 1`,
    sql`SELECT * FROM categories ORDER BY sort_order ASC, name ASC`,
    includeAllStatuses
      ? sql`SELECT * FROM products ORDER BY sort_order ASC, created_at DESC`
      : sql`SELECT * FROM products WHERE status = 'published' ORDER BY sort_order ASC, created_at DESC`,
    sql`SELECT * FROM product_images ORDER BY sort_order ASC`,
    sql`SELECT * FROM product_variants ORDER BY sort_order ASC, id ASC`,
  ]);

  const categories = categoryRows.map(mapCategoryRow);
  const categoriesMap = new Map(categories.map((c) => [c.id, c]));
  const products = mapProductsWithRelations(productRows, imageRows, variantRows, categoriesMap);
  const settings = mapSettingsRow(settingsRows[0]);

  return { settings, categories, products };
}

export async function getOwnerNotificationEmail(sql) {
  const fallback = process.env.OWNER_EMAIL || 'suplementostopparg@gmail.com';
  try {
    const rows = await sql`SELECT support_email FROM store_settings WHERE id = 'default' LIMIT 1`;
    const dbEmail = rows[0]?.support_email?.trim();
    if (dbEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dbEmail)) {
      return dbEmail;
    }
  } catch {
    // ignore DB lookup error and use fallback
  }
  return fallback;
}

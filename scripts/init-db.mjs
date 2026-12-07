import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from '@neondatabase/serverless';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile(filename) {
  const fullPath = path.join(rootDir, filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ Missing DATABASE_URL / DATABASE_URL_UNPOOLED in .env.local');
  process.exit(1);
}

// Compile src/lib/mockData.ts on the fly with esbuild so we seed the exact 33 products & settings
const built = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/lib/mockData.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const code = built.outputFiles[0].text;
const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
const { STORE_SETTINGS, CATEGORIES, PRODUCTS } = await import(dataUrl);

const schemaSql = fs.readFileSync(path.join(rootDir, 'db/schema.sql'), 'utf8');

const pool = new Pool({ connectionString });
const client = await pool.connect();

try {
  console.log('1️⃣  Applying db/schema.sql...');
  await client.query(schemaSql);
  console.log('   ✓ Schema tables and indexes ready');

  await client.query('BEGIN');

  console.log('2️⃣  Seeding store_settings...');
  await client.query(
    `INSERT INTO store_settings (
      id, store_name, legal_name, support_phone, support_email,
      instagram, instagram_handle, instagram_reel_urls,
      google_reviews_url, google_rating, google_reviews,
      hours_description, pickup_address, dispatch_address,
      free_shipping_threshold_in_cents, flat_shipping_rate_in_cents,
      shipping_rates, transfer_discount_percent, bank_alias, bank_cvu, bank_holder
    ) VALUES (
      'default', $1, $2, $3, $4,
      $5, $6, $7::jsonb,
      $8, $9, $10::jsonb,
      $11, $12, $13,
      $14, $15,
      $16::jsonb, $17, $18, $19, $20
    )
    ON CONFLICT (id) DO NOTHING`,
    [
      STORE_SETTINGS.storeName,
      STORE_SETTINGS.legalName,
      STORE_SETTINGS.supportPhone,
      STORE_SETTINGS.supportEmail,
      STORE_SETTINGS.instagram,
      STORE_SETTINGS.instagramHandle || '@suplementos_topp',
      JSON.stringify(STORE_SETTINGS.instagramReelUrls || []),
      STORE_SETTINGS.googleReviewsUrl || '',
      STORE_SETTINGS.googleRating || '5.0',
      JSON.stringify(STORE_SETTINGS.googleReviews || []),
      STORE_SETTINGS.hoursDescription,
      STORE_SETTINGS.pickupAddress,
      STORE_SETTINGS.dispatchAddress,
      STORE_SETTINGS.freeShippingThresholdInCents ?? 0,
      STORE_SETTINGS.flatShippingRateInCents ?? 500000,
      JSON.stringify(STORE_SETTINGS.shippingRates || {}),
      STORE_SETTINGS.transferDiscountPercent ?? 10,
      STORE_SETTINGS.bankAlias || 'Suplementos.top',
      STORE_SETTINGS.bankCvu || '0000076500000020117357',
      STORE_SETTINGS.bankHolder || 'Camila Cettour',
    ]
  );

  console.log(`3️⃣  Seeding ${CATEGORIES.length} categories...`);
  for (const cat of CATEGORIES) {
    await client.query(
      `INSERT INTO categories (id, name, slug, description, image_url, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         slug = EXCLUDED.slug,
         description = EXCLUDED.description,
         image_url = EXCLUDED.image_url,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW()`,
      [cat.id, cat.name, cat.slug, cat.description || null, cat.imageUrl || null, cat.sortOrder ?? 0]
    );
  }

  const { rows: existingCountRows } = await client.query('SELECT COUNT(*)::int AS count FROM products');
  const existingProductsCount = existingCountRows[0].count;
  const forceSeed = process.argv.includes('--force');

  if (existingProductsCount === 0 || forceSeed) {
    console.log(`4️⃣  Seeding ${PRODUCTS.length} real products (existing=${existingProductsCount}, force=${forceSeed})...`);
    for (let idx = 0; idx < PRODUCTS.length; idx++) {
      const p = PRODUCTS[idx];
      await client.query(
        `INSERT INTO products (
          id, category_id, name, slug, tagline, description, brand, status,
          base_price_in_cents, compare_at_price_in_cents,
          is_featured, is_new_arrival, is_best_seller,
          rating, review_count, serving_info,
          nutritional_highlights, nutritional_table, how_to_use, ingredients, sort_order
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10,
          $11, $12, $13,
          $14, $15, $16,
          $17::jsonb, $18::jsonb, $19, $20, $21
        )
        ON CONFLICT (id) DO UPDATE SET
          category_id = EXCLUDED.category_id,
          name = EXCLUDED.name,
          slug = EXCLUDED.slug,
          tagline = EXCLUDED.tagline,
          description = EXCLUDED.description,
          brand = EXCLUDED.brand,
          status = EXCLUDED.status,
          base_price_in_cents = EXCLUDED.base_price_in_cents,
          compare_at_price_in_cents = EXCLUDED.compare_at_price_in_cents,
          is_featured = EXCLUDED.is_featured,
          is_new_arrival = EXCLUDED.is_new_arrival,
          is_best_seller = EXCLUDED.is_best_seller,
          rating = EXCLUDED.rating,
          review_count = EXCLUDED.review_count,
          serving_info = EXCLUDED.serving_info,
          nutritional_highlights = EXCLUDED.nutritional_highlights,
          nutritional_table = EXCLUDED.nutritional_table,
          how_to_use = EXCLUDED.how_to_use,
          ingredients = EXCLUDED.ingredients,
          sort_order = EXCLUDED.sort_order,
          updated_at = NOW()`,
        [
          p.id,
          p.categoryId,
          p.name,
          p.slug,
          p.tagline || '',
          p.description || '',
          p.brand || 'Star Nutrition',
          p.status || 'published',
          p.basePriceInCents,
          p.compareAtPriceInCents ?? null,
          Boolean(p.isFeatured),
          Boolean(p.isNewArrival),
          Boolean(p.isBestSeller),
          p.rating ?? 5.0,
          p.reviewCount ?? 0,
          p.servingInfo || null,
          JSON.stringify(p.nutritionalHighlights || []),
          JSON.stringify(p.nutritionalTable || []),
          p.howToUse || null,
          p.ingredients || null,
          idx,
        ]
      );

      // Replace images for product
      await client.query('DELETE FROM product_images WHERE product_id = $1', [p.id]);
      for (let i = 0; i < (p.images || []).length; i++) {
        const img = p.images[i];
        await client.query(
          `INSERT INTO product_images (id, product_id, url, alt_text, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [img.id || `${p.id}-img-${i}`, p.id, img.url, img.altText || p.name, img.sortOrder ?? i]
        );
      }

      // Upsert variants for product
      for (let vIdx = 0; vIdx < (p.variants || []).length; vIdx++) {
        const v = p.variants[vIdx];
        await client.query(
          `INSERT INTO product_variants (
            id, product_id, sku, title, flavor, size,
            price_in_cents, compare_at_price_in_cents, stock, weight_grams, is_default, sort_order
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (id) DO UPDATE SET
            sku = EXCLUDED.sku,
            title = EXCLUDED.title,
            flavor = EXCLUDED.flavor,
            size = EXCLUDED.size,
            price_in_cents = EXCLUDED.price_in_cents,
            compare_at_price_in_cents = EXCLUDED.compare_at_price_in_cents,
            stock = EXCLUDED.stock,
            weight_grams = EXCLUDED.weight_grams,
            is_default = EXCLUDED.is_default,
            sort_order = EXCLUDED.sort_order,
            updated_at = NOW()`,
          [
            v.id,
            p.id,
            v.sku,
            v.title,
            v.flavor || null,
            v.size || null,
            v.priceInCents,
            v.compareAtPriceInCents ?? null,
            v.stock ?? 0,
            v.weightGrams ?? 1000,
            Boolean(v.isDefault),
            vIdx,
          ]
        );
      }
    }
  } else {
    console.log(`4️⃣  Skipping product seed (${existingProductsCount} products already exist; pass --force to overwrite)`);
  }

  await client.query('COMMIT');

  const summary = await client.query(`
    SELECT
      (SELECT COUNT(*)::int FROM categories) AS categories,
      (SELECT COUNT(*)::int FROM products) AS products,
      (SELECT COUNT(*)::int FROM product_variants) AS variants,
      (SELECT COUNT(*)::int FROM product_images) AS images,
      (SELECT COUNT(*)::int FROM orders) AS orders
  `);
  console.log('\n✅ Neon Postgres initialized & seeded successfully:', summary.rows[0]);
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('❌ DB initialization failed:', err);
  process.exit(1);
} finally {
  client.release();
  await pool.end();
}

-- ============================================================================
-- SUPLEMENTOS TOP RECOLETA — PRODUCTION POSTGRESQL SCHEMA (Neon Serverless)
-- Normalized, transactional, strict integer centavos for all monetary amounts
-- ============================================================================

CREATE TABLE IF NOT EXISTS store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  store_name TEXT NOT NULL DEFAULT 'Suplementos Top',
  legal_name TEXT NOT NULL DEFAULT 'Suplementos Top Argentina',
  support_phone TEXT NOT NULL DEFAULT '+54 9 11 6565-2990',
  support_email TEXT NOT NULL DEFAULT 'suplementostopparg@gmail.com',
  instagram TEXT NOT NULL DEFAULT 'https://www.instagram.com/suplementos_topp',
  instagram_handle TEXT NOT NULL DEFAULT '@suplementos_topp',
  instagram_reel_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_reviews_url TEXT NOT NULL DEFAULT 'https://share.google/PDpjMxsu4OHKJft0u',
  google_write_review_url TEXT NOT NULL DEFAULT 'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top#lkt=LocalPoiReviews',
  google_rating TEXT NOT NULL DEFAULT '5.0',
  google_reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
  hours_description TEXT NOT NULL DEFAULT 'Lunes a Viernes de 8:00 a 23:00 hs | Sábados de 10:00 a 18:00 hs',
  pickup_address TEXT NOT NULL DEFAULT 'Pres. José E. Uriburu 1163 (Gimnasio Top Shape), entre Av. Santa Fe y Arenales, Recoleta, CABA',
  dispatch_address TEXT NOT NULL DEFAULT 'Pres. José E. Uriburu 1163 (Gimnasio Top Shape), Recoleta, CABA',
  free_shipping_threshold_in_cents BIGINT NOT NULL DEFAULT 0 CHECK (free_shipping_threshold_in_cents >= 0),
  flat_shipping_rate_in_cents BIGINT NOT NULL DEFAULT 500000 CHECK (flat_shipping_rate_in_cents >= 0),
  shipping_rates JSONB NOT NULL DEFAULT '{"cabaInCents":500000,"gba1InCents":670000,"gba2InCents":870000,"gba3InCents":970000,"interiorInCents":990000}'::jsonb,
  transfer_discount_percent INT NOT NULL DEFAULT 10 CHECK (transfer_discount_percent BETWEEN 0 AND 50),
  bank_alias TEXT NOT NULL DEFAULT 'Suplementos.top',
  bank_cvu TEXT NOT NULL DEFAULT '0000076500000020117357',
  bank_holder TEXT NOT NULL DEFAULT 'Camila Cettour',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT 'Star Nutrition',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  base_price_in_cents BIGINT NOT NULL DEFAULT 0 CHECK (base_price_in_cents >= 0),
  compare_at_price_in_cents BIGINT CHECK (compare_at_price_in_cents IS NULL OR compare_at_price_in_cents >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  review_count INT NOT NULL DEFAULT 0,
  serving_info TEXT,
  nutritional_highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  nutritional_table JSONB NOT NULL DEFAULT '[]'::jsonb,
  how_to_use TEXT,
  ingredients TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  title TEXT NOT NULL,
  flavor TEXT,
  size TEXT,
  price_in_cents BIGINT NOT NULL CHECK (price_in_cents >= 0),
  compare_at_price_in_cents BIGINT CHECK (compare_at_price_in_cents IS NULL OR compare_at_price_in_cents >= 0),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  weight_grams INT DEFAULT 1000,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_dni TEXT NOT NULL,
  delivery_method TEXT NOT NULL DEFAULT 'shipping' CHECK (delivery_method IN ('shipping', 'pickup')),
  shipping_address JSONB,
  subtotal_in_cents BIGINT NOT NULL CHECK (subtotal_in_cents >= 0),
  shipping_fee_in_cents BIGINT NOT NULL DEFAULT 0 CHECK (shipping_fee_in_cents >= 0),
  discount_in_cents BIGINT NOT NULL DEFAULT 0 CHECK (discount_in_cents >= 0),
  total_in_cents BIGINT NOT NULL CHECK (total_in_cents >= 0),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'approved', 'rejected', 'refunded', 'cancelled')),
  fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled' CHECK (fulfillment_status IN ('unfulfilled', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'cancelled')),
  payment_method TEXT,
  mercadopago_payment_id TEXT,
  tracking_number TEXT,
  shipping_carrier TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  variant_title TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '',
  unit_price_in_cents BIGINT NOT NULL CHECK (unit_price_in_cents >= 0),
  quantity INT NOT NULL CHECK (quantity > 0),
  total_price_in_cents BIGINT NOT NULL CHECK (total_price_in_cents >= 0)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id BIGSERIAL PRIMARY KEY,
  variant_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('initial', 'sale', 'admin_edit', 'bulk_reset', 'cancellation')),
  quantity_change INT NOT NULL,
  balance_after INT NOT NULL,
  reference_id TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_events (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'mercadopago',
  event_id TEXT NOT NULL UNIQUE,
  order_number TEXT,
  status TEXT,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_security (
  id TEXT PRIMARY KEY DEFAULT 'default',
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  totp_secret TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast storefront reads, admin queries, and foreign key joins
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status_sort ON products(status, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_product_variants_sku ON product_variants(sku);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_fulfillment_status ON orders(fulfillment_status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_variant_id ON stock_movements(variant_id, created_at DESC);

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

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

const built = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/lib/mockData.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const dataUrl = `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text, 'utf8').toString('base64')}`;
const { STORE_SETTINGS } = await import(dataUrl);

const sql = neon(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);

await sql`
  ALTER TABLE store_settings
  ADD COLUMN IF NOT EXISTS google_write_review_url TEXT NOT NULL DEFAULT 'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top#lkt=LocalPoiReviews'
`;

await sql`
  UPDATE store_settings
  SET
    google_write_review_url = ${STORE_SETTINGS.googleWriteReviewUrl},
    google_reviews = CASE
      WHEN jsonb_array_length(COALESCE(google_reviews, '[]'::jsonb)) = 0
      THEN ${JSON.stringify(STORE_SETTINGS.googleReviews)}::jsonb
      ELSE google_reviews
    END,
    updated_at = NOW()
  WHERE id = 'default'
`;

const [row] = await sql`
  SELECT google_reviews_url, google_write_review_url, jsonb_array_length(google_reviews) AS reviews_count
  FROM store_settings
  WHERE id = 'default'
`;
console.log('✅ Synced store_settings in Neon Postgres:', row);

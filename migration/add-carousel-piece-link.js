require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
const client = new Client({ connectionString });
(async () => {
  await client.connect();
  await client.query('ALTER TABLE "carousels" ADD COLUMN IF NOT EXISTS "piece_id" text');
  await client.query('CREATE INDEX IF NOT EXISTS "carousels_piece_id_idx" ON "carousels"("piece_id")');
  await client.query('DO $$ BEGIN ALTER TABLE "carousels" ADD CONSTRAINT "carousels_piece_id_fkey" FOREIGN KEY ("piece_id") REFERENCES "pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$');
  await client.end();
  console.log('Added optional carousels.piece_id link');
})().catch(async error => { console.error(error); try { await client.end(); } catch {} process.exit(1); });

require('dotenv').config({ path: '.env' });
const { Client } = require('pg');
(async () => {
  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();
  await client.query(`CREATE TABLE IF NOT EXISTS piece_status_events (id TEXT PRIMARY KEY, piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE, from_status TEXT, to_status TEXT NOT NULL, actor TEXT NOT NULL DEFAULT 'human', created_at TIMESTAMP NOT NULL DEFAULT now()); CREATE INDEX IF NOT EXISTS piece_status_events_piece_idx ON piece_status_events(piece_id, created_at DESC);`);
  await client.end(); console.log('piece_status_events ready');
})().catch((error) => { console.error(error); process.exit(1); });

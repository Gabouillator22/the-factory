require('dotenv').config();
const { Client } = require('pg');

const ddl = `
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS chain_id TEXT;
ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS reusable_angle TEXT;
ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS ai_analyzed_at TIMESTAMP;
CREATE TABLE IF NOT EXISTS piece_outcomes (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL REFERENCES pieces(id),
  published_at TIMESTAMP NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  retention DOUBLE PRECISION,
  verdict TEXT NOT NULL,
  reasons TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  read_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS agent_memory (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE(scope, key)
);
CREATE TABLE IF NOT EXISTS recycle_queue (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL REFERENCES pieces(id),
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'suggested',
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
`;

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  await client.query(ddl);
  await client.end();
  console.log('Orchestrator tables and columns are ready.');
}
main().catch((error) => { console.error(error); process.exit(1); });

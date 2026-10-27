require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
const client = new Client({ connectionString });
(async () => {
  await client.connect();
  try { await client.query("ALTER TYPE \"AgentModel\" ADD VALUE IF NOT EXISTS 'gpt_4o'"); }
  finally { await client.end(); }
  console.log('AgentModel now supports gpt_4o');
})().catch(async error => { console.error(error); try { await client.end(); } catch {} process.exit(1); });

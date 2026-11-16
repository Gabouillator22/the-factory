// Local credentials must win over the checked-in/default .env when running migrations.
require('dotenv').config({ path: '.env.local' });
require('dotenv').config();
const { Client } = require('pg');

function assertFactoryOnly(sql) {
  if (/\bnerve_/i.test(String(sql))) {
    throw new Error('Factory SQL cannot reference Nerve tables or objects.');
  }
}

async function connect() {
  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();
  return {
    client,
    query(text, values) {
      assertFactoryOnly(text);
      return client.query(text, values);
    },
    async end() { await client.end(); },
  };
}

module.exports = { connect, assertFactoryOnly };


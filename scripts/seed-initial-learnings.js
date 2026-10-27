require('dotenv').config();
const { Client } = require('pg');
async function main() { const client = new Client({ connectionString: process.env.DIRECT_URL }); await client.connect(); const value = { patterns: [{ observation: 'No outcome history has been recorded yet; keep testing clear hooks, concrete proof, and one CTA.', confidence: 0.25, applies_to: ['all'] }], updated_at: new Date().toISOString() }; await client.query(`INSERT INTO settings (key,value,updated_at) VALUES ('learnings_current',$1,now()) ON CONFLICT (key) DO NOTHING`, [JSON.stringify(value)]); await client.end(); console.log('Initial learnings document is ready.'); }
main().catch((error) => { console.error(error); process.exit(1); });

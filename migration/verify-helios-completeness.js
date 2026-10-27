require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
(async()=>{await client.connect();for(const table of ['script_structures_lib','ctas','resources','ai_providers','ai_models','agent_model_bindings']){const r=await client.query(`SELECT count(*)::int AS count FROM ${table}`);console.log(`${table}: ${r.rows[0].count}`)}await client.end()})().catch(e=>{console.error(e);process.exit(1)});

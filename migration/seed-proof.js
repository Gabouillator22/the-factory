require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
(async()=>{const c=new Client({connectionString:process.env.DIRECT_URL||process.env.DATABASE_URL});await c.connect();await c.query(`INSERT INTO settings(key,value,updated_at) VALUES ('gabriel_proof','[]'::jsonb,now()),('gabriel_tested','[]'::jsonb,now()) ON CONFLICT(key) DO NOTHING`);await c.end();console.log('Proof settings seeded as empty arrays (no invented claims).')})().catch(e=>{console.error(e);process.exit(1)});

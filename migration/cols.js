require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL }); await c.connect();
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_name=$1 ORDER BY ordinal_position`, [process.argv[2]]);
  console.log(r.rows.map(x=>x.column_name).join(", ")); await c.end();
})();

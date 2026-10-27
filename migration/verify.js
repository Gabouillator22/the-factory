require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const tables = ["pillars","ideas","hooks","competitors","scraped_posts","pieces","scripts","playbooks","weekly_plans"];
  for (const t of tables) {
    const r = await c.query(`SELECT count(*) FROM ${t}`);
    console.log(t.padEnd(16), r.rows[0].count);
  }
  await c.end();
})();

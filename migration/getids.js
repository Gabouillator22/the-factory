require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const i = await c.query("SELECT id, title FROM ideas LIMIT 3");
  console.log("ideas:", i.rows);
  const s = await c.query("SELECT id, title FROM scraped_posts LIMIT 3");
  console.log("scraped:", s.rows);
  await c.end();
})();

require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const r = await c.query(`
    SELECT count(*) total,
      count(*) FILTER (WHERE text ~* '\\((insert|noun|action|result|number)[^)]*\\)' OR text ~ '#') templates,
      count(*) FILTER (WHERE text ~* '^https?://|igsh=') links_in_text,
      (SELECT count(*) FROM pg_extension WHERE extname='pg_trgm') trgm
    FROM hooks`);
  console.table(r.rows);
  await c.end();
})();

require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`ALTER TYPE "PieceStatus" ADD VALUE IF NOT EXISTS 'idea' BEFORE 'backlog'`);
  const r = await c.query(
    `SELECT e.enumlabel FROM pg_type t JOIN pg_enum e ON t.oid=e.enumtypid WHERE t.typname='PieceStatus' ORDER BY e.enumsortorder`
  );
  console.log("PieceStatus values now:", r.rows.map((x) => x.enumlabel));
  await c.end();
})();

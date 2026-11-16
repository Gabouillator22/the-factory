const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query("ALTER TABLE life_character ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb");
    console.log('Lifesium character metadata ready');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });

// Idempotent: extra cast members added after the first seed (the Mentor). Portrait tiles live in public/cast/.
const { connect } = require('./_db');
const extra = [
  { key: 'mentor', name: 'The Mentor', title: 'Weekly Debrief', circle: 'operator', domain: 'business', voice: 'Unhurried, dry, numbers first. Asks one question and waits.', unlock: 1 },
];
(async () => {
  const db = await connect();
  let n = 0;
  try {
    for (const c of extra) {
      const r = await db.query(
        `INSERT INTO life_cast (id, key, name, title, circle, domain, inspiration, voice, frameworks, triggers, affinity, unlock_level, portrait_url, active)
         VALUES ($1,$2,$3,$4,$5,$6,NULL,$7,'[]'::jsonb,'{}'::jsonb,0,$8,$9,true)
         ON CONFLICT (key) DO NOTHING`,
        ['c' + Date.now().toString(36) + c.key, c.key, c.name, c.title, c.circle, c.domain, c.voice, c.unlock, `/cast/${c.key}.jpg`]
      );
      n += r.rowCount;
    }
    console.log(JSON.stringify({ cast_extra_inserted: n }));
  } finally { await db.end?.(); }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

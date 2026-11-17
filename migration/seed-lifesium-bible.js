// Idempotent seed: lifesium-bible.json → life_campaigns, life_seasons, etc.
const { connect } = require('./_db');
const b = require('./data/lifesium-bible.json');
const cuid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

(async () => {
  const db = await connect();
  const r = {};
  try {
    // Campaigns: idempotent by key
    let n = 0;
    for (const c of b.campaigns) {
      await db.query(
        `INSERT INTO life_campaigns (key, name, type, goal, deadline, status)
         VALUES ($1, $2, $3, $4, $5, 'active')
         ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name`,
        [c.key, c.name, c.type, c.goal, c.deadline || null]
      );
      n++;
    }
    r.campaigns_seeded = n;

    // Seasons
    n = 0;
    for (const s of b.seasons) {
      await db.query(
        `INSERT INTO life_seasons (key, "index", name, start, "end", theme, boss_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (key) DO NOTHING`,
        [s.key, s.index, s.name, s.start, s.end, s.theme, s.boss]
      );
      n++;
    }
    r.seasons_seeded = n;

    // Chapters
    n = 0;
    for (const ch of b.chapters) {
      await db.query(
        `INSERT INTO life_chapters (key, season_key, "index", name, start, "end", goal)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (key) DO NOTHING`,
        [ch.key, ch.season, ch.index, ch.name, ch.start, ch.end, ch.goal]
      );
      n++;
    }
    r.chapters_seeded = n;

    // Skills
    n = 0;
    for (const sk of b.skills.items) {
      await db.query(
        `INSERT INTO life_skills (key, hours, rank_index) VALUES ($1, 0, -1)
         ON CONFLICT (key) DO NOTHING`,
        [sk.key]
      );
      n++;
    }
    r.skills_seeded = n;

    // Vaults
    n = 0;
    for (const v of b.vaults.items) {
      await db.query(
        `INSERT INTO life_vaults (key, pct, balance_cents) VALUES ($1, $2, 0)
         ON CONFLICT (key) DO NOTHING`,
        [v.key, v.default_pct]
      );
      n++;
    }
    r.vaults_seeded = n;

    console.log(JSON.stringify(r, null, 2));
  } finally {
    await db.end?.();
  }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

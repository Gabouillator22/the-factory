// Idempotent seed: lifesium-bible.json → life_campaigns, life_seasons, etc.
const { connect } = require('./_db');
const b = require('./data/lifesium-bible.json');
const cuid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

(async () => {
  const db = await connect();
  const r = {};
  try {
    // Campaigns
    let n = 0;
    for (const c of b.campaigns) {
      const res = await db.query(
        `INSERT INTO life_campaigns (key, name, type, goal, deadline, status) VALUES ($1, $2, $3, $4, $5, 'active')
         ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, goal = EXCLUDED.goal, deadline = EXCLUDED.deadline`,
        [c.key, c.name, c.type, c.goal, c.deadline || null]
      );
      n += res.rowCount;
    }
    r.campaigns_seeded = n;

    // Seasons
    n = 0;
    for (const s of b.seasons) {
      const res = await db.query(
        `INSERT INTO life_seasons (key, index, name, start, end, theme, boss_key) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, start = EXCLUDED.start, end = EXCLUDED.end, theme = EXCLUDED.theme, boss_key = EXCLUDED.boss_key`,
        [s.key, s.index, s.name, s.start, s.end, s.theme, s.boss]
      );
      n += res.rowCount;
    }
    r.seasons_seeded = n;

    // Chapters
    n = 0;
    for (const ch of b.chapters) {
      const res = await db.query(
        `INSERT INTO life_chapters (key, season_key, index, name, start, end, goal) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, start = EXCLUDED.start, end = EXCLUDED.end, goal = EXCLUDED.goal`,
        [ch.key, ch.season, ch.index, ch.name, ch.start, ch.end, ch.goal]
      );
      n += res.rowCount;
    }
    r.chapters_seeded = n;

    // Encounters
    n = 0;
    for (const enc of b.atlas.encounters) {
      const res = await db.query(
        `INSERT INTO life_encounters (key, place_hint, parts, unlock) VALUES ($1, $2, $3, $4)
         ON CONFLICT (key) DO UPDATE SET parts = EXCLUDED.parts, unlock = EXCLUDED.unlock`,
        [enc.key, enc.where, JSON.stringify(enc.parts), enc.unlock]
      );
      n += res.rowCount;
    }
    r.encounters_seeded = n;

    // Skills
    n = 0;
    for (const sk of b.skills.items) {
      const res = await db.query(
        `INSERT INTO life_skills (key, hours, rank_index) VALUES ($1, 0, -1)
         ON CONFLICT (key) DO NOTHING`,
        [sk.key]
      );
      n += res.rowCount;
    }
    r.skills_seeded = n;

    // Vaults
    n = 0;
    for (const v of b.vaults.items) {
      const res = await db.query(
        `INSERT INTO life_vaults (key, pct, balance_cents) VALUES ($1, $2, 0)
         ON CONFLICT (key) DO UPDATE SET pct = EXCLUDED.pct`,
        [v.key, v.default_pct]
      );
      n += res.rowCount;
    }
    r.vaults_seeded = n;

    // Heat: seed day 1
    const day1 = new Date(b.world.tz_date || '2026-11-17');
    const existing = await db.query(`SELECT * FROM life_heat_events WHERE day = $1`, [day1]);
    if (existing.rows.length === 0) {
      await db.query(
        `INSERT INTO life_heat_events (id, day, delta, reason, heat_after) VALUES ($1, $2, 0, 'start', 0)`,
        [cuid(), day1]
      );
      r.heat_day1 = 'seeded';
    }

    console.log(JSON.stringify(r, null, 2));
  } finally {
    await db.end?.();
  }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

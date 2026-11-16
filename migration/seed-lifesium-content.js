// Idempotent seed of Lifesium gameplay content (migration/data/lifesium-content.json).
const { connect } = require('./_db');
const content = require('./data/lifesium-content.json');
const cuid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

async function tableExists(db, name) {
  const r = await db.query('SELECT to_regclass($1) AS t', [`public.${name}`]);
  return Boolean(r.rows[0]?.t);
}

(async () => {
  const db = await connect();
  const report = {};
  try {
    // Habits: upsert by name (life_habits has no key column); keep user edits to active.
    let n = 0;
    for (const h of content.habits) {
      const r = await db.query(
        `INSERT INTO life_habits (id, name, category, cadence, points_per_completion, xp_per_completion, proof, cast_key, active)
         SELECT $1, $2, $3, $4, $5, $6, $7, $8, true
         WHERE NOT EXISTS (SELECT 1 FROM life_habits WHERE name = $2)`,
        [cuid(), h.name, h.category, h.cadence, h.points, h.xp, h.proof, h.cast_key]
      );
      n += r.rowCount;
    }
    report.habits_inserted = n;

    // Challenge templates: upsert by key, overwrite content fields, keep active.
    n = 0;
    for (const c of content.challenge_templates) {
      const r = await db.query(
        `INSERT INTO life_challenge_templates (id, key, title_seed, description, cast_key, domain, discomfort, proof, verification, xp, points, window_hours, conditions, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true)
         ON CONFLICT (key) DO UPDATE SET title_seed = EXCLUDED.title_seed, description = EXCLUDED.description, cast_key = EXCLUDED.cast_key,
           domain = EXCLUDED.domain, discomfort = EXCLUDED.discomfort, proof = EXCLUDED.proof, verification = EXCLUDED.verification,
           xp = EXCLUDED.xp, points = EXCLUDED.points, window_hours = EXCLUDED.window_hours, conditions = EXCLUDED.conditions`,
        [cuid(), c.key, c.title_seed, c.description, c.cast_key, c.domain, c.discomfort, c.proof, c.verification, c.xp, c.points, c.window_hours, JSON.stringify(c.conditions || {})]
      );
      n += r.rowCount;
    }
    report.templates_upserted = n;

    if (await tableExists(db, 'life_badges')) {
      n = 0;
      for (const b of content.badges) {
        const r = await db.query(
          `INSERT INTO life_badges (id, key, name, description, icon) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, icon = EXCLUDED.icon`,
          [cuid(), b.key, b.name, b.description, b.icon]
        );
        n += r.rowCount;
      }
      report.badges_upserted = n;
    } else report.badges = 'table life_badges missing — skipped';

    if (await tableExists(db, 'life_story_missions')) {
      n = 0;
      const campaign = require('./data/lifesium-campaign.json');
      const todayLocal = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.LIFESIUM_TZ || 'Asia/Bangkok' }).format(new Date());
      const current = campaign.chapters.find((c) => c.start <= todayLocal && todayLocal <= c.end);
      const chapter = current ? current.index : 1;
      report.current_chapter = current ? `${current.index} ${current.name}` : 'none';
      for (const story of content.story_missions) {
        const r = await db.query(
          `INSERT INTO life_story_missions (id, key, chapter, title_seed, giver_key, domain, proof, xp, points, description, completes_when, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
           ON CONFLICT (key) DO UPDATE SET chapter=EXCLUDED.chapter,title_seed=EXCLUDED.title_seed,giver_key=EXCLUDED.giver_key,domain=EXCLUDED.domain,proof=EXCLUDED.proof,xp=EXCLUDED.xp,points=EXCLUDED.points,description=EXCLUDED.description,completes_when=EXCLUDED.completes_when,status=CASE WHEN life_story_missions.status='completed' THEN 'completed' ELSE EXCLUDED.status END`,
          [cuid(), story.key, story.chapter, story.title_seed, story.giver_key, story.domain, story.proof, story.xp, story.points, story.description, JSON.stringify(story.completes_when), story.chapter <= chapter ? 'available' : 'locked']
        );
        n += r.rowCount;
      }
      report.story_missions_seeded = n;
    } else report.story_missions = 'table missing — run migration/add-lifesium-story-goals.js';

    if (await tableExists(db, 'life_goals')) {
      n = 0;
      for (const [index, goal] of content.goals_defaults.entries()) {
        const key = `${goal.metric}_${index + 1}`;
        const r = await db.query(
          `INSERT INTO life_goals (id,key,metric,target,direction,horizon_months,cast_key,note,status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active')
           ON CONFLICT (key) DO UPDATE SET metric=EXCLUDED.metric,target=EXCLUDED.target,direction=EXCLUDED.direction,horizon_months=EXCLUDED.horizon_months,cast_key=EXCLUDED.cast_key,note=EXCLUDED.note`,
          [cuid(), key, goal.metric, goal.target, goal.direction, goal.months, goal.cast_key, goal.note || null]
        );
        n += r.rowCount;
      }
      report.goals_seeded = n;
    } else report.goals = 'table missing — run migration/add-lifesium-story-goals.js';

    // Retire the previous generic pack. Only unmodified seed rows: habits are deactivated, story/goal seeds removed if not completed.
    const ret = content.retired || {};
    if (ret.habits?.length) { const r = await db.query('UPDATE life_habits SET active = false WHERE name = ANY($1) AND active = true', [ret.habits]); report.habits_retired = r.rowCount; }
    if (ret.templates?.length) { const r = await db.query('UPDATE life_challenge_templates SET active = false WHERE key = ANY($1) AND active = true', [ret.templates]); report.templates_retired = r.rowCount; }
    if (ret.story?.length && await tableExists(db, 'life_story_missions')) { const keep = content.story_missions.map((x) => x.key); const r = await db.query("DELETE FROM life_story_missions WHERE key = ANY($1) AND NOT (key = ANY($2)) AND status <> 'completed'", [ret.story, keep]); report.story_retired = r.rowCount; }
    if (ret.goals?.length && await tableExists(db, 'life_goals')) { const r = await db.query("DELETE FROM life_goals WHERE key = ANY($1) AND status = 'active'", [ret.goals]); report.goals_retired = r.rowCount; }
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await db.end?.();
  }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

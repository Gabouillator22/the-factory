// Idempotent migration: LOT27 tables from lifesium-bible.json
const { connect } = require('./_db');

const sql = (s, ...vars) => ({ text: s, values: vars });

(async () => {
  const db = await connect();
  const r = {};
  try {
    // Create new tables (idempotent)
    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_campaigns (
        key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        goal TEXT,
        deadline DATE,
        deadline_confirm BOOLEAN DEFAULT false,
        status TEXT,
        meta JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.campaigns_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_seasons (
        key TEXT PRIMARY KEY,
        "index" INT NOT NULL,
        name TEXT NOT NULL,
        start DATE NOT NULL,
        "end" DATE NOT NULL,
        theme TEXT,
        boss_key TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.seasons_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_chapters (
        key TEXT PRIMARY KEY,
        season_key TEXT NOT NULL,
        "index" INT NOT NULL,
        name TEXT NOT NULL,
        start DATE NOT NULL,
        "end" DATE NOT NULL,
        goal TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.chapters_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_encounters (
        key TEXT PRIMARY KEY,
        place_hint TEXT,
        parts JSONB NOT NULL,
        unlock TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.encounters_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_encounter_progress (
        id TEXT PRIMARY KEY,
        encounter_key TEXT NOT NULL,
        place_id TEXT NOT NULL,
        part INT NOT NULL,
        done_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.encounter_progress_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_skills (
        key TEXT PRIMARY KEY,
        hours INT DEFAULT 0,
        rank_index INT DEFAULT -1,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.skills_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_skill_logs (
        id TEXT PRIMARY KEY,
        skill_key TEXT NOT NULL,
        day DATE NOT NULL,
        hours INT NOT NULL,
        extra JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.skill_logs_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_heat_events (
        id TEXT PRIMARY KEY,
        day DATE UNIQUE NOT NULL,
        delta INT NOT NULL,
        reason TEXT NOT NULL,
        heat_after INT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.heat_events_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_vaults (
        key TEXT PRIMARY KEY,
        pct INT NOT NULL,
        balance_cents BIGINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.vaults_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_vault_events (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        cents BIGINT NOT NULL,
        vault_key TEXT NOT NULL,
        ref TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.vault_events_table = 'created';

    await db.query(sql(`
      CREATE TABLE IF NOT EXISTS life_collection_progress (
        id TEXT PRIMARY KEY,
        collection_key TEXT NOT NULL,
        place_id TEXT NOT NULL,
        day DATE NOT NULL,
        UNIQUE (collection_key, place_id, day),
        created_at TIMESTAMP DEFAULT NOW()
      )
    `));
    r.collection_progress_table = 'created';

    // Alter existing tables
    const hasCol = async (table, col) => {
      const res = await db.query(sql(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
        table, col
      ));
      return res.rows.length > 0;
    };

    if (!(await hasCol('life_habits', 'campaign_key'))) {
      await db.query(sql(`ALTER TABLE life_habits ADD COLUMN campaign_key TEXT DEFAULT 'iron_discipline'`));
      r.habits_campaign_key = 'added';
    }

    if (!(await hasCol('life_missions', 'campaign_key'))) {
      await db.query(sql(`ALTER TABLE life_missions ADD COLUMN campaign_key TEXT DEFAULT 'iron_discipline'`));
      r.missions_campaign_key = 'added';
    }

    if (!(await hasCol('life_story_missions', 'campaign_key'))) {
      await db.query(sql(`ALTER TABLE life_story_missions ADD COLUMN campaign_key TEXT DEFAULT 'iron_discipline'`));
      r.story_missions_campaign_key = 'added';
    }

    if (!(await hasCol('life_story_missions', 'kind'))) {
      await db.query(sql(`ALTER TABLE life_story_missions ADD COLUMN kind TEXT DEFAULT 'story'`));
      r.story_missions_kind = 'added';
    }

    if (!(await hasCol('life_challenge_templates', 'campaign_key'))) {
      await db.query(sql(`ALTER TABLE life_challenge_templates ADD COLUMN campaign_key TEXT DEFAULT 'iron_discipline'`));
      r.templates_campaign_key = 'added';
    }

    if (!(await hasCol('life_places', 'pin_type'))) {
      await db.query(sql(`ALTER TABLE life_places ADD COLUMN pin_type TEXT`));
      r.places_pin_type = 'added';
    }

    if (!(await hasCol('life_places', 'zone_key'))) {
      await db.query(sql(`ALTER TABLE life_places ADD COLUMN zone_key TEXT`));
      r.places_zone_key = 'added';
    }

    if (!(await hasCol('life_places', 'rarity'))) {
      await db.query(sql(`ALTER TABLE life_places ADD COLUMN rarity TEXT`));
      r.places_rarity = 'added';
    }

    if (!(await hasCol('life_places', 'collection_key'))) {
      await db.query(sql(`ALTER TABLE life_places ADD COLUMN collection_key TEXT`));
      r.places_collection_key = 'added';
    }

    if (!(await hasCol('life_xp_events', 'breakdown'))) {
      await db.query(sql(`ALTER TABLE life_xp_events ADD COLUMN breakdown JSONB`));
      r.xp_events_breakdown = 'added';
    }

    console.log(JSON.stringify(r, null, 2));
  } finally {
    await db.end?.();
  }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

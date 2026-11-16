// Additive, idempotent Lifesium world primitives. Uses the guarded Factory DB client.
const { connect } = require('./_db');
const campaign = require('./data/lifesium-campaign.json');
const content = require('./data/lifesium-content.json');
const makeId = (prefix) => `${prefix}_${require('crypto').randomUUID()}`;
const allowedTypes = ['main','side','daily','challenge','story','random','bounty','deadline','weekly'];

(async () => {
  const db = await connect();
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS life_regions (
      key TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL DEFAULT '', lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL, approx BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_places (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, map_type TEXT NOT NULL, lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL,
      region_key TEXT REFERENCES life_regions(key) ON DELETE SET NULL, source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','google','seed')),
      google_place_id TEXT UNIQUE, rating DOUBLE PRECISION, favorite BOOLEAN NOT NULL DEFAULT FALSE,
      visited_count INTEGER NOT NULL DEFAULT 0, last_visited_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT life_places_unique_position UNIQUE (name, lat, lng)
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_spawn_slots (
      id TEXT PRIMARY KEY, day DATE NOT NULL, planned_at TIMESTAMPTZ NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('random_drop','checkin','nudge')),
      consumed_at TIMESTAMPTZ, mission_id TEXT REFERENCES life_missions(id) ON DELETE SET NULL, source TEXT NOT NULL DEFAULT 'director',
      UNIQUE (day, planned_at, kind)
    )`);
    await db.query('CREATE INDEX IF NOT EXISTS life_spawn_slots_due_idx ON life_spawn_slots(planned_at,consumed_at)');
    await db.query(`CREATE TABLE IF NOT EXISTS life_place_visits (
      id TEXT PRIMARY KEY, place_id TEXT NOT NULL REFERENCES life_places(id) ON DELETE CASCADE, day DATE NOT NULL,
      lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL, verified BOOLEAN NOT NULL DEFAULT FALSE,
      capture_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (place_id,day)
    )`);
    await db.query(`ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS place_id TEXT REFERENCES life_places(id) ON DELETE SET NULL`);
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS map_type TEXT');
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS region_key TEXT REFERENCES life_regions(key) ON DELETE SET NULL');
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS bounty BOOLEAN NOT NULL DEFAULT FALSE');
    await db.query('ALTER TABLE life_habits ADD COLUMN IF NOT EXISTS key TEXT');
    await db.query("ALTER TABLE life_habits ADD COLUMN IF NOT EXISTS rules JSONB NOT NULL DEFAULT '{}'::jsonb");

    for (const region of campaign.regions || []) {
      await db.query(`INSERT INTO life_regions (key,name,tagline,lat,lng,approx) VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT (key) DO UPDATE SET name=EXCLUDED.name,tagline=EXCLUDED.tagline,lat=EXCLUDED.lat,lng=EXCLUDED.lng,approx=EXCLUDED.approx`,
        [region.key, region.name, region.tagline || '', region.lat, region.lng, region.approx !== false]);
    }

    const habits = new Map((content.habits || []).map((h) => [h.name, h]));
    const rows = await db.query('SELECT id,name FROM life_habits ORDER BY created_at NULLS LAST,id');
    for (const row of rows.rows) {
      const seed = habits.get(row.name);
      const key = seed?.key || row.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      await db.query('UPDATE life_habits SET key=$2,rules=$3::jsonb WHERE id=$1 AND (key IS NULL OR key=$2)', [row.id, key, JSON.stringify(seed?.rules || {})]);
    }
    await db.query('CREATE UNIQUE INDEX IF NOT EXISTS life_habits_key_unique ON life_habits(key) WHERE key IS NOT NULL');

    const saved = await db.query("SELECT value FROM settings WHERE key='saved_places'");
    const places = Array.isArray(saved.rows[0]?.value) ? saved.rows[0].value : [];
    let imported = 0;
    for (const [index, place] of places.entries()) {
      if (!place || typeof place !== 'object') continue;
      const lat = Number(place.lat), lng = Number(place.lng), name = String(place.label || `Saved place ${index + 1}`).slice(0, 160);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      const region = (campaign.regions || []).find((r) => Math.hypot(r.lat-lat, (r.lng-lng)*Math.cos(lat*Math.PI/180)) < 0.035);
      const result = await db.query(`INSERT INTO life_places (id,name,map_type,lat,lng,region_key,source)
        VALUES ($1,$2,'home',$3,$4,$5,'manual') ON CONFLICT (name,lat,lng) DO NOTHING`,
        [makeId('place'), name, lat, lng, region?.key || null]);
      imported += result.rowCount || 0;
    }
    await db.query("INSERT INTO settings (key,value,updated_at) VALUES ('world_places_migrated','true'::jsonb,now()) ON CONFLICT (key) DO NOTHING");

    await db.query(`UPDATE life_missions SET type = CASE
      WHEN lower(trim(type)) IN ('main mission','main') THEN 'main'
      WHEN lower(trim(type)) IN ('side mission','side') THEN 'side'
      WHEN lower(trim(type)) IN ('random drop','random') THEN 'random'
      WHEN lower(trim(type)) IN ('challenge','drill') THEN 'challenge'
      WHEN lower(trim(type)) IN ('story','story mission') THEN 'story'
      WHEN lower(trim(type)) IN ('weekly','weekly op') THEN 'weekly'
      WHEN lower(trim(type)) IN ('bounty') THEN 'bounty'
      WHEN lower(trim(type)) IN ('deadline','daily') THEN lower(trim(type))
      ELSE 'challenge' END`);
    await db.query('ALTER TABLE life_missions DROP CONSTRAINT IF EXISTS life_missions_type_allowed');
    await db.query(`ALTER TABLE life_missions ADD CONSTRAINT life_missions_type_allowed CHECK (type = ANY (ARRAY[${allowedTypes.map((t) => `'${t}'`).join(',')}])) NOT VALID`);
    await db.query('ALTER TABLE life_missions VALIDATE CONSTRAINT life_missions_type_allowed');
    console.log(JSON.stringify({ regions: (campaign.regions || []).length, habits_keyed: rows.rowCount, saved_places_imported: imported, mission_types: allowedTypes }, null, 2));
  } finally { await db.end(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });

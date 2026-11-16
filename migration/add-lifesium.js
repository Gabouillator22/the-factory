const { connect } = require('./_db');

const sql = `
CREATE TABLE IF NOT EXISTS life_character (
  id TEXT PRIMARY KEY, codename TEXT NOT NULL, level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0, total_points INTEGER NOT NULL DEFAULT 0,
  rank_title TEXT NOT NULL DEFAULT 'Rookie', portrait_url TEXT, property_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_xp_events (
  id TEXT PRIMARY KEY, source_type TEXT NOT NULL, source_id TEXT NOT NULL,
  xp_delta INTEGER NOT NULL CHECK (xp_delta >= 0), points_delta INTEGER NOT NULL CHECK (points_delta >= 0),
  domain TEXT NOT NULL, verified BOOLEAN NOT NULL DEFAULT false, reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(source_type, source_id)
);
CREATE TABLE IF NOT EXISTS life_cast (
  id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, title TEXT NOT NULL,
  circle TEXT NOT NULL, domain TEXT NOT NULL, inspiration TEXT, voice TEXT NOT NULL,
  frameworks JSONB NOT NULL DEFAULT '{}'::jsonb, triggers JSONB NOT NULL DEFAULT '[]'::jsonb,
  affinity INTEGER NOT NULL DEFAULT 0, unlock_level INTEGER NOT NULL DEFAULT 1,
  portrait_url TEXT, playlist_url TEXT, active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_challenge_templates (
  id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, title_seed TEXT NOT NULL, description TEXT NOT NULL,
  cast_key TEXT NOT NULL REFERENCES life_cast(key), domain TEXT NOT NULL, discomfort INTEGER NOT NULL,
  proof TEXT NOT NULL, verification TEXT NOT NULL, xp INTEGER NOT NULL, points INTEGER NOT NULL,
  window_hours INTEGER NOT NULL, conditions JSONB NOT NULL DEFAULT '{}'::jsonb, active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS life_missions (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, brief TEXT NOT NULL, giver_key TEXT NOT NULL REFERENCES life_cast(key),
  type TEXT NOT NULL, domain TEXT NOT NULL, source TEXT NOT NULL, challenge_template_id TEXT,
  entity_link TEXT, proof TEXT NOT NULL, xp_reward INTEGER NOT NULL, points_reward INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed', expires_at TIMESTAMPTZ, verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), accepted_at TIMESTAMPTZ, completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS life_missions_status_expires_idx ON life_missions(status, expires_at);
CREATE TABLE IF NOT EXISTS life_habits (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, cadence TEXT NOT NULL,
  points_per_completion INTEGER NOT NULL, xp_per_completion INTEGER NOT NULL, proof TEXT NOT NULL,
  cast_key TEXT REFERENCES life_cast(key), active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_habit_logs (
  id TEXT PRIMARY KEY, habit_id TEXT NOT NULL REFERENCES life_habits(id), day DATE NOT NULL,
  capture_id TEXT, note TEXT, verified BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(habit_id, day)
);
CREATE TABLE IF NOT EXISTS life_captures (
  id TEXT PRIMARY KEY, image_url TEXT NOT NULL, taken_at TIMESTAMPTZ NOT NULL, kind TEXT NOT NULL,
  analysis JSONB NOT NULL DEFAULT '{}'::jsonb, confidence NUMERIC(3,2) NOT NULL DEFAULT 0,
  used_for JSONB NOT NULL DEFAULT '[]'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_rival_scores (
  rival_key TEXT PRIMARY KEY REFERENCES life_cast(key), points INTEGER NOT NULL DEFAULT 0, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_rival_events (
  id TEXT PRIMARY KEY, rival_key TEXT NOT NULL REFERENCES life_cast(key), reason_key TEXT NOT NULL UNIQUE,
  points INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_badges (
  id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL, icon TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS life_badge_awards (
  badge_id TEXT PRIMARY KEY REFERENCES life_badges(id), awarded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS life_push_subscriptions (
  id TEXT PRIMARY KEY, endpoint TEXT NOT NULL UNIQUE, keys JSONB NOT NULL, device_label TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION prevent_lifesium_xp_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'life_xp_events is append-only'; END; $$;
DROP TRIGGER IF EXISTS life_xp_events_immutable ON life_xp_events;
CREATE TRIGGER life_xp_events_immutable BEFORE UPDATE OR DELETE ON life_xp_events
FOR EACH ROW EXECUTE FUNCTION prevent_lifesium_xp_mutation();
`;

(async () => {
  const db = await connect();
  try { await db.query(sql); console.log('Lifesium Phase A tables ready'); }
  finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });

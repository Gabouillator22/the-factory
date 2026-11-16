const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS life_story_missions (
        id text PRIMARY KEY,
        key text NOT NULL UNIQUE,
        chapter integer NOT NULL,
        title_seed text NOT NULL,
        giver_key text NOT NULL,
        domain text NOT NULL,
        proof text NOT NULL,
        xp integer NOT NULL,
        points integer NOT NULL,
        description text NOT NULL,
        completes_when jsonb NOT NULL DEFAULT '{}'::jsonb,
        status text NOT NULL DEFAULT 'locked' CHECK (status IN ('locked', 'available', 'completed')),
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS life_story_missions_chapter_status_idx ON life_story_missions (chapter, status);
      ALTER TABLE life_story_missions ADD COLUMN IF NOT EXISTS proof_data jsonb;
      CREATE TABLE IF NOT EXISTS life_goals (
        id text PRIMARY KEY,
        key text NOT NULL UNIQUE,
        metric text NOT NULL,
        target double precision NOT NULL,
        direction text NOT NULL CHECK (direction IN ('above', 'below')),
        horizon_months integer NOT NULL DEFAULT 1,
        cast_key text NOT NULL,
        note text,
        status text NOT NULL DEFAULT 'active',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS life_goals_metric_status_idx ON life_goals (metric, status);
      CREATE TABLE IF NOT EXISTS life_protocol_runs (
        day date PRIMARY KEY,
        habit_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('Lifesium story, goals and protocol tables ready.');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });

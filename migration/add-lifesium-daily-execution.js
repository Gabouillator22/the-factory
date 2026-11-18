// LOT29: idempotent storage for the daily execution loop. Run with `node migration/add-lifesium-daily-execution.js`.
const { connect } = require('./_db');
const bible = require('./data/lifesium-bible.json');

(async () => {
  const db = await connect();
  try {
    await db.query('BEGIN');
    await db.query(`CREATE TABLE IF NOT EXISTS life_programs (
      id TEXT PRIMARY KEY, start_day DATE NOT NULL, length_days INT NOT NULL CHECK (length_days BETWEEN 1 AND 200),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','done')), created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`);
    await db.query('ALTER TABLE life_programs DROP CONSTRAINT IF EXISTS life_programs_length_days_check');
    await db.query('ALTER TABLE life_programs ADD CONSTRAINT life_programs_length_days_check CHECK (length_days BETWEEN 1 AND 200)');
    await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS life_programs_one_active_uidx ON life_programs ((status)) WHERE status = 'active'`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_directions (
      campaign_key TEXT PRIMARY KEY, line TEXT NOT NULL DEFAULT '' CHECK (char_length(line) <= 140), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_morning_steps (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, why TEXT, hard BOOLEAN NOT NULL DEFAULT FALSE, icon TEXT NOT NULL DEFAULT 'Circle',
      habit_id TEXT, sort INT NOT NULL DEFAULT 0, active BOOLEAN NOT NULL DEFAULT TRUE
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_morning_logs (
      id TEXT PRIMARY KEY, day DATE NOT NULL, step_id TEXT NOT NULL REFERENCES life_morning_steps(id) ON DELETE CASCADE,
      done_at TIMESTAMP NOT NULL DEFAULT NOW(), UNIQUE(day, step_id)
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_day_plans (
      day DATE PRIMARY KEY, goals_read_at TIMESTAMP, planned_at TIMESTAMP
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_day_actions (
      id TEXT PRIMARY KEY, day DATE NOT NULL, position INT NOT NULL CHECK (position BETWEEN 1 AND 5), title TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','mission','calendar')), ref_id TEXT, done_at TIMESTAMP,
      UNIQUE(day, position)
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS life_day_scores (
      day DATE PRIMARY KEY, pct INT NOT NULL DEFAULT 0 CHECK (pct BETWEEN 0 AND 100), parts JSONB NOT NULL DEFAULT '{}'::jsonb,
      counts BOOLEAN NOT NULL DEFAULT FALSE, closed_at TIMESTAMP
    )`);
    await db.query('ALTER TABLE life_captures ADD COLUMN IF NOT EXISTS daily_proof BOOLEAN NOT NULL DEFAULT FALSE');
    await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS life_captures_daily_proof_day_uidx
      ON life_captures (((taken_at AT TIME ZONE 'Asia/Bangkok')::date)) WHERE daily_proof = TRUE`);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const season = bible.seasons.find((item) => item.start <= today && today <= item.end) || bible.seasons[0];
    const startDay = season.start > today ? new Date(`${today}T00:00:00Z`).toISOString().slice(0, 10) : season.start;
    const lengthDays = Math.floor((Date.parse(`${season.end}T00:00:00Z`) - Date.parse(`${startDay}T00:00:00Z`)) / 86400000) + 1;
    await db.query(`INSERT INTO life_programs (id, start_day, length_days, status)
      SELECT 'season-' || $1, $2::date, $3, 'active'
      WHERE NOT EXISTS (SELECT 1 FROM life_programs WHERE status = 'active')`, [season.key, startDay, lengthDays]);
    const steps = [
      ['mirror', 'Mirror', 'Mirror', 1], ['bed', 'Make the bed', 'Bed', 2], ['scale', 'Weigh in', 'Scale', 3],
      ['first_light', 'Get first light', 'Sun', 4], ['workspace', 'Open the workspace', 'PanelsTopLeft', 5],
    ];
    for (const [id, label, icon, sort] of steps) await db.query(
      `INSERT INTO life_morning_steps (id, label, icon, sort, active) VALUES ($1,$2,$3,$4,TRUE) ON CONFLICT (id) DO NOTHING`,
      [id, label, icon, sort]
    );
    await db.query('COMMIT');
    console.log('LOT29 daily execution tables ready.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { await db.end(); }
})().catch((error) => { console.error('LOT29 migration failed:', error.message); process.exitCode = 1; });

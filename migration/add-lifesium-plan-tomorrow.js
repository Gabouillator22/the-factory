// LOT30 P3: plan details for tomorrow's five and body preparation.
const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query('BEGIN');
    await db.query(`ALTER TABLE life_day_actions
      ADD COLUMN IF NOT EXISTS slot VARCHAR(16),
      ADD COLUMN IF NOT EXISTS planned_time TIME(0),
      ADD COLUMN IF NOT EXISTS is_hard BOOLEAN NOT NULL DEFAULT FALSE`);
    await db.query(`ALTER TABLE life_day_plans
      ADD COLUMN IF NOT EXISTS wake_time VARCHAR(5),
      ADD COLUMN IF NOT EXISTS workout_type VARCHAR(24),
      ADD COLUMN IF NOT EXISTS workout_time VARCHAR(5),
      ADD COLUMN IF NOT EXISTS meal_plan_variant VARCHAR(40),
      ADD COLUMN IF NOT EXISTS clothes_bag_ready BOOLEAN NOT NULL DEFAULT FALSE`);
    await db.query('ALTER TABLE life_day_actions DROP CONSTRAINT IF EXISTS life_day_actions_source_check');
    await db.query(`ALTER TABLE life_day_actions ADD CONSTRAINT life_day_actions_source_check
      CHECK (source IN ('manual','mission','calendar','business'))`);
    await db.query('COMMIT');
    console.log('LOT30 P3 plan columns ready.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { await db.end(); }
})().catch((error) => { console.error('LOT30 P3 migration failed:', error.message); process.exitCode = 1; });

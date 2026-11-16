const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE biz_calendar_events ADD COLUMN IF NOT EXISTS task_id TEXT');
    await db.query('CREATE INDEX IF NOT EXISTS biz_calendar_events_task_id_idx ON biz_calendar_events(task_id)');
    await db.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'biz_calendar_events_task_id_fkey') THEN
        ALTER TABLE biz_calendar_events ADD CONSTRAINT biz_calendar_events_task_id_fkey FOREIGN KEY (task_id) REFERENCES biz_tasks(id) ON DELETE SET NULL;
      END IF;
    END $$`);
    console.log('Calendar task link ready');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });

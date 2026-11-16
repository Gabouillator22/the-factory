const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS life_cast_chatter (
        id text PRIMARY KEY,
        day date NOT NULL,
        thread_key text NOT NULL,
        speaker_key text NOT NULL,
        to_key text,
        line varchar(160) NOT NULL,
        topic text NOT NULL,
        trigger text,
        scheduled_at timestamptz NOT NULL,
        seen_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (day, thread_key, speaker_key)
      );
      CREATE INDEX IF NOT EXISTS life_cast_chatter_due_idx ON life_cast_chatter (scheduled_at, seen_at);
      CREATE TABLE IF NOT EXISTS life_pulse_runs (
        slot text PRIMARY KEY,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    console.log('Lifesium live systems tables ready.');
  } finally {
    await db.end();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });

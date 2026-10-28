// Add an editable talking frame to each script version. Safe to run repeatedly.
const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS frame jsonb');
    await db.query('ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS frame_text text');
    await db.query(`
      INSERT INTO public.agent_model_bindings (agent_name, model_id, temperature, max_tokens)
      SELECT 'talking-frame', model_id, 0.35, 1400
      FROM public.agent_model_bindings WHERE agent_name = 'instagram-reel-writer'
      ON CONFLICT (agent_name) DO NOTHING
    `);
    console.log('scripts.frame, scripts.frame_text and talking-frame binding ready (binding copied when reel writer binding exists)');
  } finally {
    await db.end();
  }
})().catch((error) => { console.error(error); process.exit(1); });

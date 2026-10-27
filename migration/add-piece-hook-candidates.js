// Idempotent: a piece can carry filled hook candidates (jsonb array of {template_hook_id, template, filled, pattern}).
// When Gabriel links a template hook, the hook-filler produces 2 variants, stored here.
// The UI shows them so he can pick one as the active piece.hook_text before generating a script.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS hook_candidates jsonb DEFAULT '[]'::jsonb`);
  console.log('pieces.hook_candidates column ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });

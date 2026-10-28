// LOT 15: additive, idempotent core-idea storage and legacy talking-frame backfill.
// Existing frame columns stay in place for recovery; the canonical home is now pieces.core_idea.
const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS core_idea jsonb`);
    await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS core_idea_version integer NOT NULL DEFAULT 0`);
    await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS core_idea_updated_at timestamptz`);
    await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS hooks_idea_version integer`);
    await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS hooks_generated_at timestamptz`);
    await db.query(`ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS based_on_idea_version integer`);
    await db.query(`
      INSERT INTO public.agent_model_bindings (agent_name, model_id, temperature, max_tokens)
      SELECT 'core-idea', model_id, 0.35, 2200
      FROM public.agent_model_bindings
      WHERE agent_name = 'instagram-reel-writer'
      ON CONFLICT (agent_name) DO NOTHING
    `);
    await db.query(`
      WITH legacy AS (
        SELECT DISTINCT ON (s.piece_id)
          s.piece_id,
          s.frame,
          s.frame_text,
          p.title,
          p.angle,
          p.pain,
          p.resolution,
          s.created_at
        FROM public.scripts s
        JOIN public.pieces p ON p.id = s.piece_id
        WHERE (s.frame IS NOT NULL OR s.frame_text IS NOT NULL OR s.output_mode = 'frame')
        ORDER BY s.piece_id, s.version DESC NULLS LAST, s.created_at DESC
      )
      UPDATE public.pieces p
      SET core_idea = jsonb_build_object(
        'thesis', COALESCE(legacy.angle, legacy.title, ''),
        'problem', COALESCE(legacy.pain, ''),
        'resolution', COALESCE(legacy.frame->>'resolution_cue', legacy.resolution, ''),
        'beats', COALESCE(legacy.frame->'beats', '[]'::jsonb),
        'examples', '[]'::jsonb,
        'cta_keyword', COALESCE(legacy.frame->>'cta_keyword', ''),
        'cta_promise', COALESCE(legacy.frame->>'cta_promise', ''),
        'legacy_frame_text', COALESCE(legacy.frame_text, ''),
        'generatedBy', 'ai',
        'generatedAt', legacy.created_at,
        'editedByUser', false,
        'source', 'legacy-frame'
      ),
      core_idea_version = 1,
      core_idea_updated_at = legacy.created_at
      FROM legacy
      WHERE p.id = legacy.piece_id AND p.core_idea IS NULL
    `);
    console.log('LOT 15 core idea columns, binding, and legacy frame backfill ready');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });

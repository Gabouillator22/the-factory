// Idempotent: Carousel Studio (LOT 13). Design systems, reference assets, an orchestrated run with
// gated stages (mirrors Gabriel's CONTENT MACHINE state.json), per-slide versions, image generations
// (Higgsfield CLI / openai / mock), the live co-creation chat, and editable carousel memory.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`CREATE TABLE IF NOT EXISTS public.design_systems (
    id text PRIMARY KEY, name text NOT NULL, version integer NOT NULL DEFAULT 1, spec jsonb NOT NULL DEFAULT '{}'::jsonb,
    source_asset_ids text[] NOT NULL DEFAULT '{}', is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.reference_assets (
    id text PRIMARY KEY, kind text NOT NULL, url text, local_path text, notes text, created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`ALTER TABLE public.carousels ADD COLUMN IF NOT EXISTS design_system_id text`);
  await db.query(`ALTER TABLE public.carousels ADD COLUMN IF NOT EXISTS status text`);
  await db.query(`ALTER TABLE public.carousels ADD COLUMN IF NOT EXISTS aspect text`);
  await db.query(`ALTER TABLE public.carousels ADD COLUMN IF NOT EXISTS credits_spent double precision NOT NULL DEFAULT 0`);
  await db.query(`ALTER TABLE public.slides ADD COLUMN IF NOT EXISTS mode text`);
  await db.query(`ALTER TABLE public.slides ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false`);
  await db.query(`ALTER TABLE public.slides ADD COLUMN IF NOT EXISTS current_version_id text`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.carousel_runs (
    id text PRIMARY KEY, carousel_id text NOT NULL REFERENCES public.carousels(id), mode text NOT NULL DEFAULT 'gated-production',
    stage text NOT NULL DEFAULT 'intake', status text NOT NULL DEFAULT 'draft', state jsonb NOT NULL DEFAULT '{}'::jsonb,
    settings jsonb NOT NULL DEFAULT '{}'::jsonb, credits_spent double precision NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.carousel_run_steps (
    id text PRIMARY KEY, run_id text NOT NULL REFERENCES public.carousel_runs(id), agent text NOT NULL, status text NOT NULL DEFAULT 'queued',
    input_ref jsonb, output_ref jsonb, duration_ms integer, credits double precision, error text, created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.carousel_artifacts (
    id text PRIMARY KEY, run_id text NOT NULL REFERENCES public.carousel_runs(id), kind text NOT NULL, version integer NOT NULL DEFAULT 1,
    content text, approved boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.image_generations (
    id text PRIMARY KEY, provider text NOT NULL, model text, prompt text, params jsonb, reference_asset_ids text[] NOT NULL DEFAULT '{}',
    remote_job_id text, remote_url text, local_path text, credits double precision, status text NOT NULL DEFAULT 'queued', error text,
    created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.slide_versions (
    id text PRIMARY KEY, slide_id text NOT NULL REFERENCES public.slides(id), version integer NOT NULL DEFAULT 1, copy jsonb, json_prompt jsonb,
    image_generation_id text, render_path text, text_mode text, qa jsonb, created_by text NOT NULL DEFAULT 'user', note text,
    created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.carousel_chat_messages (
    id text PRIMARY KEY, carousel_id text NOT NULL REFERENCES public.carousels(id), role text NOT NULL, content text NOT NULL,
    tool_calls jsonb, created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS public.carousel_memory (
    id text PRIMARY KEY, kind text NOT NULL, content text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE INDEX IF NOT EXISTS carousel_runs_carousel_idx ON public.carousel_runs (carousel_id)`);
  await db.query(`CREATE INDEX IF NOT EXISTS slide_versions_slide_idx ON public.slide_versions (slide_id, version)`);
  await db.query(`CREATE INDEX IF NOT EXISTS carousel_chat_carousel_idx ON public.carousel_chat_messages (carousel_id, created_at)`);
  console.log('carousel studio tables ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });

// Idempotent: content formats become data instead of a fixed Postgres enum. A format belongs to a
// platform (the same slug can exist on several), has a label and a "kind" that decides which writing
// agent handles it (reel, carousel, post, thread, longform, newsletter). pieces.format,
// production_goals.format and task_templates.format change from the PieceFormat enum to text so any
// format added in Settings is valid everywhere. The old enum type stays in the database, unused.
const { connect } = require('./_db');

const BASE = {
  instagram: [['yapping', 'Talking head', 'reel'], ['broll_tofu', 'B-roll', 'reel'], ['short', 'Reel', 'reel'], ['carousel_designed', 'Designed carousel', 'carousel']],
  youtube: [['youtube_long', 'Long-form video', 'longform'], ['short', 'Short', 'reel']],
  x: [['tweet', 'Single post', 'post'], ['x_thread', 'Thread', 'thread']],
  linkedin: [['linkedin_post', 'LinkedIn post', 'post'], ['carousel_thread', 'Carousel', 'carousel']],
  tiktok: [['short', 'Short video', 'reel'], ['yapping', 'Talking head', 'reel']],
  email: [['newsletter', 'Newsletter', 'newsletter']],
};
const LABELS = { short: 'Reel', yapping: 'Talking head', broll_tofu: 'B-roll', carousel_designed: 'Designed carousel', carousel_thread: 'Thread-style carousel', tweet: 'Single post', x_thread: 'Thread', youtube_long: 'Long-form video', linkedin_post: 'LinkedIn post', newsletter: 'Newsletter' };
const kindOf = (slug) => /^carousel/.test(slug) ? 'carousel' : slug === 'x_thread' ? 'thread' : slug === 'tweet' || slug === 'linkedin_post' ? 'post' : slug === 'youtube_long' ? 'longform' : slug === 'newsletter' ? 'newsletter' : 'reel';

(async () => { const db = await connect(); try {
  await db.query(`CREATE TABLE IF NOT EXISTS public.content_formats (
    id text PRIMARY KEY, platform "Platform" NOT NULL, slug text NOT NULL, label text NOT NULL, kind text NOT NULL DEFAULT 'reel',
    position integer NOT NULL DEFAULT 0, archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);
  await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS content_formats_platform_slug_uq ON public.content_formats (platform, slug)`);

  const targets = [['pieces', 'format'], ['production_goals', 'format'], ['task_templates', 'format']];
  const pending = [];
  for (const [table, column] of targets) {
    const r = await db.query(`SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name=$2`, [table, column]);
    if (r.rows[0] && r.rows[0].data_type === 'USER-DEFINED') pending.push([table, column]);
  }
  if (pending.length) {
    // A view (v_pillar_stats) reads pieces.format, and Postgres refuses to change a column type under a
    // view. Capture the definitions, drop them, alter, and recreate them unchanged, all in one transaction.
    const views = await db.query(`SELECT DISTINCT view_name FROM information_schema.view_column_usage WHERE table_schema='public' AND column_name='format' AND table_name = ANY($1)`, [targets.map((t) => t[0])]);
    const defs = [];
    for (const { view_name } of views.rows) {
      const d = await db.query(`SELECT pg_get_viewdef(c.oid, true) AS def FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=$1 AND c.relkind='v'`, [view_name]);
      if (d.rows[0]) defs.push([view_name, d.rows[0].def]);
    }
    await db.query('BEGIN');
    try {
      for (const [name] of defs) await db.query(`DROP VIEW IF EXISTS public.${name}`);
      for (const [table, column] of pending) { await db.query(`ALTER TABLE public.${table} ALTER COLUMN ${column} TYPE text USING ${column}::text`); console.log(`${table}.${column} -> text`); }
      for (const [name, def] of defs) await db.query(`CREATE VIEW public.${name} AS ${def}`);
      await db.query('COMMIT');
    } catch (e) { await db.query('ROLLBACK'); throw e; }
  }

  let created = 0;
  const upsert = async (platform, slug, label, kind, position) => {
    const r = await db.query(`INSERT INTO public.content_formats (id, platform, slug, label, kind, position) VALUES ($1,$2::"Platform",$3,$4,$5,$6) ON CONFLICT (platform, slug) DO NOTHING`, [`cf_${platform}_${slug}`, platform, slug, label, kind, position]);
    created += r.rowCount;
  };
  for (const [platform, list] of Object.entries(BASE)) for (let i = 0; i < list.length; i++) await upsert(platform, list[i][0], list[i][1], list[i][2], i + 1);
  // Never leave an existing piece on a format that is not in the list: add whatever real data uses.
  const used = await db.query(`SELECT DISTINCT unnest(platform)::text AS platform, format FROM public.pieces WHERE deleted_at IS NULL AND format IS NOT NULL`);
  for (const row of used.rows) await upsert(row.platform, row.format, LABELS[row.format] || row.format.replace(/_/g, ' '), kindOf(row.format), 50);
  console.log(`content_formats ready (${created} new rows)`);
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });

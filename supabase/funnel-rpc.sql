-- F1: deterministic editorial funnel snapshot for the pilotage screen.
-- Apply this function in the Supabase SQL editor or through the normal
-- migration workflow. It reads only persisted ideas and content pieces.
CREATE OR REPLACE FUNCTION public.funnel_pilotage()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH funnel_steps(step, position) AS (
    VALUES ('TOFU', 1), ('MOFU', 2), ('BOFU', 3), ('Unassigned', 4)
  ),
  idea_counts AS (
    SELECT COALESCE(funnel::text, 'Unassigned') AS step, COUNT(*)::int AS count
    FROM public.ideas
    WHERE deleted_at IS NULL
    GROUP BY COALESCE(funnel::text, 'Unassigned')
  ),
  piece_counts AS (
    SELECT
      COALESCE(funnel::text, 'Unassigned') AS step,
      COUNT(*)::int AS count,
      COUNT(*) FILTER (
        WHERE published_at IS NOT NULL
          OR status::text IN ('posted', 'analyzed')
      )::int AS published
    FROM public.pieces
    WHERE deleted_at IS NULL
    GROUP BY COALESCE(funnel::text, 'Unassigned')
  ),
  steps AS (
    SELECT
      f.step,
      COALESCE(i.count, 0) AS ideas,
      COALESCE(p.count, 0) AS pieces,
      COALESCE(p.published, 0) AS published
    FROM funnel_steps f
    LEFT JOIN idea_counts i USING (step)
    LEFT JOIN piece_counts p USING (step)
  )
  SELECT jsonb_build_object(
    'asOf', now(),
    'totals', jsonb_build_object(
      'ideas', COALESCE((SELECT SUM(ideas) FROM steps), 0),
      'pieces', COALESCE((SELECT SUM(pieces) FROM steps), 0),
      'published', COALESCE((SELECT SUM(published) FROM steps), 0),
      'publishedThisMonth', (
        SELECT COUNT(*)::int
        FROM public.pieces
        WHERE deleted_at IS NULL
          AND published_at >= date_trunc('month', now())
          AND published_at < date_trunc('month', now()) + interval '1 month'
      )
    ),
    'steps', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'step', step,
          'ideas', ideas,
          'pieces', pieces,
          'published', published
        ) ORDER BY position
      )
      FROM steps
    ), '[]'::jsonb)
  );
$$;

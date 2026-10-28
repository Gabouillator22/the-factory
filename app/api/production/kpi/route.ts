import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { getOrCreateWeek, listWeeks } from '../../../../lib/production-weeks';
import { BUCKETS } from '../../../../lib/production-kpi';

export const dynamic = 'force-dynamic';

// KPIs work with or without filters. No platform / no format means "all of them": targets of every active
// format are summed and every piece counts. Resolution per format: this week's override, else the template.
type Goal = { weeklyPlanId: string | null; platform: string; format: string; weeklyTarget: number };
type Row = { platform: string; format: string; status: string; n: number };

async function loadGoals(db: any, weekId: string): Promise<Goal[]> {
  return db.productionGoal.findMany({ where: { OR: [{ weeklyPlanId: null }, { weeklyPlanId: weekId }] } });
}
const targetFor = (goals: Goal[], weekId: string, platform: string, format: string) =>
  goals.find((g) => g.weeklyPlanId === weekId && g.platform === platform && g.format === format)?.weeklyTarget
  ?? goals.find((g) => g.weeklyPlanId === null && g.platform === platform && g.format === format)?.weeklyTarget ?? 0;

async function statusRows(db: any, weekId: string | null): Promise<Row[]> {
  return weekId
    ? db.$queryRaw`SELECT unnest(platform)::text AS platform, format, status::text AS status, count(*)::int AS n FROM pieces WHERE deleted_at IS NULL AND production_week_id = ${weekId} GROUP BY 1, 2, 3`
    : db.$queryRaw`SELECT unnest(platform)::text AS platform, format, status::text AS status, count(*)::int AS n FROM pieces WHERE deleted_at IS NULL AND production_week_id IS NULL GROUP BY 1, 2, 3`;
}

export async function GET(request: NextRequest) {
  const db: any = getPrisma();
  const query = request.nextUrl.searchParams;
  const platform = query.get('platform') || '';
  const format = query.get('format') || '';
  const inScope = (p: string, f: string) => (!platform || p === platform) && (!format || f === format);
  const formats: Array<{ platform: string; slug: string; label: string }> = (await db.contentFormat.findMany({ where: { archived: false }, orderBy: [{ platform: 'asc' }, { position: 'asc' }] })).filter((f: any) => inScope(f.platform, f.slug));
  const trendWeeks = query.get('trendWeeks');

  if (trendWeeks) {
    const count = Math.min(26, Math.max(1, Number(trendWeeks) || 8));
    const weeks = await listWeeks(db, { before: count - 1, after: 0 });
    const series = [];
    for (const week of weeks) {
      const goals = await loadGoals(db, week.id);
      const target = formats.reduce((sum, f) => sum + targetFor(goals, week.id, f.platform, f.slug), 0);
      const rows = (await statusRows(db, week.id)).filter((r) => inScope(r.platform, r.format));
      series.push({ week: { id: week.id, label: week.weekLabel, start: week.startDate, end: week.endDate }, target, assigned: rows.reduce((s, r) => s + r.n, 0), posted: rows.filter((r) => r.status === 'posted').reduce((s, r) => s + r.n, 0) });
    }
    return NextResponse.json({ series });
  }

  const weekId = query.get('weekId');
  const week = weekId ? await db.weeklyPlan.findUnique({ where: { id: weekId } }) : await getOrCreateWeek(db, new Date());
  if (!week) return NextResponse.json({ error: 'Week not found' }, { status: 404 });
  const goals = await loadGoals(db, week.id);
  const target = formats.reduce((sum, f) => sum + targetFor(goals, week.id, f.platform, f.slug), 0);
  const weekRows = (await statusRows(db, week.id)).filter((r) => inScope(r.platform, r.format));
  const backlogRows = (await statusRows(db, null)).filter((r) => inScope(r.platform, r.format));
  const sum = (rows: Row[], statuses: string[]) => rows.filter((r) => statuses.includes(r.status)).reduce((s, r) => s + r.n, 0);
  const buckets = BUCKETS.map((b) => ({ key: b.key, label: b.label, color: b.color, count: sum(weekRows, b.statuses), backlog: sum(backlogRows, b.statuses), target }));

  // Per platform + format, so the "all of them" view can show where the gap is.
  const breakdown = formats.map((f) => {
    const mine = weekRows.filter((r) => r.platform === f.platform && r.format === f.slug);
    return { platform: f.platform, format: f.slug, label: f.label, target: targetFor(goals, week.id, f.platform, f.slug), planned: mine.reduce((s, r) => s + r.n, 0), posted: mine.filter((r) => r.status === 'posted').reduce((s, r) => s + r.n, 0) };
  });
  return NextResponse.json({ week: { id: week.id, label: week.weekLabel, start: week.startDate, end: week.endDate }, buckets, breakdown, scope: { platform: platform || null, format: format || null }, hasTarget: target > 0 });
}

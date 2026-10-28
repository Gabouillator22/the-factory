import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { getOrCreateWeek, listWeeks } from '../../../../lib/production-weeks';
import { computeBuckets } from '../../../../lib/production-kpi';

async function resolveTarget(db: any, weekId: string | null, platform: string, format: string) {
  if (!platform || !format) return 0;
  if (weekId) {
    const override = await db.productionGoal.findFirst({ where: { weeklyPlanId: weekId, platform, format } });
    if (override) return override.weeklyTarget;
  }
  const template = await db.productionGoal.findFirst({ where: { weeklyPlanId: null, platform, format } });
  return template?.weeklyTarget || 0;
}

export async function GET(request: NextRequest) {
  const db: any = getPrisma();
  const query = request.nextUrl.searchParams;
  const platform = query.get('platform') || '';
  const format = query.get('format') || '';
  const trendWeeks = query.get('trendWeeks');

  if (trendWeeks) {
    const count = Math.min(26, Math.max(1, Number(trendWeeks) || 8));
    const weeks = await listWeeks(db, { before: count - 1, after: 0 });
    const series = await Promise.all(weeks.map(async (week: any) => {
      const target = await resolveTarget(db, week.id, platform, format);
      const where: any = { productionWeekId: week.id, deletedAt: null };
      if (platform) where.platform = { has: platform };
      if (format) where.format = format;
      const [assigned, posted] = await Promise.all([
        db.piece.count({ where }),
        db.piece.count({ where: { ...where, status: 'posted' } }),
      ]);
      return { week: { id: week.id, label: week.weekLabel, start: week.startDate, end: week.endDate }, target, assigned, posted };
    }));
    return NextResponse.json({ series });
  }

  const weekId = query.get('weekId');
  const week = weekId ? await db.weeklyPlan.findUnique({ where: { id: weekId } }) : await getOrCreateWeek(db, new Date());
  if (!week) return NextResponse.json({ error: 'Week not found' }, { status: 404 });
  const target = await resolveTarget(db, week.id, platform, format);
  const where: any = { productionWeekId: week.id, deletedAt: null };
  if (platform) where.platform = { has: platform };
  if (format) where.format = format;
  const pieces = await db.piece.findMany({ where, select: { status: true } });
  const buckets = computeBuckets(pieces, target);
  return NextResponse.json({ week: { id: week.id, label: week.weekLabel, start: week.startDate, end: week.endDate }, buckets, hasTarget: Boolean(platform && format) });
}

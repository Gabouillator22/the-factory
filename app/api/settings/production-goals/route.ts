import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { platforms } from '../../../../lib/validation';
import { assertCompatibleFormat } from '../../../../lib/formats';

export async function GET(request: NextRequest) {
  const db: any = getPrisma();
  const weekId = request.nextUrl.searchParams.get('weekId');
  const template = await db.productionGoal.findMany({ where: { weeklyPlanId: null } });
  const overrides = weekId ? await db.productionGoal.findMany({ where: { weeklyPlanId: weekId } }) : [];
  return NextResponse.json({ template, overrides });
}

export async function PUT(request: NextRequest) {
  try {
    const db: any = getPrisma();
    const body = await request.json();
    const platform = String(body.platform || '');
    const format = String(body.format || '');
    const weeklyTarget = Number(body.weeklyTarget);
    const weekId = body.weekId ? String(body.weekId) : null;
    if (!platforms.includes(platform as any)) return NextResponse.json({ error: 'Invalid platform' }, { status: 400 });
    try { await assertCompatibleFormat(platform, format); } catch (e) { return NextResponse.json({ error: String((e as Error).message) }, { status: 400 }); }
    if (!Number.isFinite(weeklyTarget) || weeklyTarget < 0) return NextResponse.json({ error: 'weeklyTarget must be a non-negative number' }, { status: 400 });
    const existing = await db.productionGoal.findFirst({ where: { platform, format, weeklyPlanId: weekId } });
    const goal = existing
      ? await db.productionGoal.update({ where: { id: existing.id }, data: { weeklyTarget } })
      : await db.productionGoal.create({ data: { platform, format, weeklyTarget, weeklyPlanId: weekId } });
    return NextResponse.json({ goal });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

// Weeks as a real, queryable entity (WeeklyPlan), Monday–Sunday. Pieces, tasks, shoot batches and
// goal overrides all key off this. Legacy Airtable import left one duplicate start_date in the
// table with no DB-level uniqueness to lean on (see migration/add-production-kpi.js) — every
// lookup here is written to be safe under that: prefer a row with linked pieces, else the oldest.

const DAY_MS = 24 * 60 * 60 * 1000;

export function weekRange(date: Date): { start: Date; end: Date } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(d.getTime() + diffToMonday * DAY_MS);
  const end = new Date(start.getTime() + 6 * DAY_MS);
  return { start, end };
}

export function weekLabel(start: Date, end: Date): string {
  const fmt = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return `${fmt(start)} - ${fmt(end)}`;
}

export async function getOrCreateWeek(db: any, date: Date) {
  const { start, end } = weekRange(date);
  const candidates = await db.weeklyPlan.findMany({ where: { startDate: start }, include: { _count: { select: { productionPieces: true } } }, orderBy: { id: 'asc' } });
  if (candidates.length) {
    const withPieces = candidates.find((c: any) => c._count.productionPieces > 0);
    return withPieces || candidates[0];
  }
  return db.weeklyPlan.create({ data: { startDate: start, endDate: end, weekLabel: weekLabel(start, end) } });
}

export async function listWeeks(db: any, { from = new Date(), before = 4, after = 8 }: { from?: Date; before?: number; after?: number } = {}) {
  const { start: currentStart } = weekRange(from);
  const dates: Date[] = [];
  for (let i = -before; i <= after; i++) dates.push(new Date(currentStart.getTime() + i * 7 * DAY_MS));
  const weeks = [];
  for (const d of dates) weeks.push(await getOrCreateWeek(db, d));
  return weeks.sort((a: any, b: any) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

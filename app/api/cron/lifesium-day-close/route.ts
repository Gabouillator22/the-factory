import { NextResponse } from "next/server";
import bible from "../../../../migration/data/lifesium-bible.json";
import { cronError } from "../../../../lib/cron";
import { getPrisma } from "../../../../lib/prisma";
import { dayKey, recalculateDay } from "../../../../lib/lifesium/day-service";
import { awardXp } from "../../../../lib/lifesium/xp-engine";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma(), today = dayKey(), day = new Date(new Date(`${today}T00:00:00+07:00`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const computed = await recalculateDay(day), date = new Date(`${day}T00:00:00.000Z`);
  const core = (bible.earn_daily as any[]).filter((item) => item.core);
  const either = core.find((item) => item.either_of)?.either_of;
  const required = core.filter((item) => !item.either_of).map((item) => item.key);
  const habits = await prisma.lifeHabit.findMany({ where: { key: { in: core.map((item) => item.key) } }, select: { id: true, key: true } });
  const logs = await prisma.lifeHabitLog.findMany({ where: { day: date, habitId: { in: habits.map((item) => item.id) } }, select: { habitId: true } });
  const logged = new Set(logs.map((log) => log.habitId));
  const keysDone = new Set(habits.filter((habit) => logged.has(habit.id)).map((habit) => habit.key));
  const allCoreDone = required.every((key) => keysDone.has(key)) && (!either || core.filter((item) => item.either_of === either).some((item) => keysDone.has(item.key)));
  const perfect = computed.counts && allCoreDone;
  const closedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const existing = await tx.lifeDayScore.findUnique({ where: { day: date } });
    if (!existing?.closedAt) await tx.lifeDayScore.upsert({ where: { day: date }, create: { day: date, pct: computed.pct, counts: computed.counts, parts: computed.parts, closedAt }, update: { pct: computed.pct, counts: computed.counts, parts: computed.parts, closedAt } });
    const latest = await tx.$queryRaw<Array<{ heat_after: number }>>`SELECT heat_after FROM life_heat_events ORDER BY day DESC LIMIT 1`;
    const prior = Number(latest[0]?.heat_after || 0);
    const delta = perfect ? -1 : 1;
    const heatAfter = Math.max(0, Math.min(5, prior + delta));
    await tx.$executeRaw`INSERT INTO life_heat_events (id, day, delta, reason, heat_after) VALUES (${crypto.randomUUID()}, ${date}, ${delta}, ${perfect ? "perfect_day" : "missed_core_day"}, ${heatAfter}) ON CONFLICT (day) DO NOTHING`;
  });
  if (perfect) await awardXp({ sourceType: "daily_perfect_day", sourceId: day, domain: "discipline", xpDelta: Number(bible.perfect_day_bonus), pointsDelta: Number(bible.perfect_day_bonus), verified: true, reason: "Perfect Day bonus" });
  const final = await prisma.lifeDayScore.findUnique({ where: { day: date } });
  return NextResponse.json({ day, closed: Boolean(final?.closedAt), counts: Boolean(final?.counts), perfectDay: perfect, heatApplied: true });
}

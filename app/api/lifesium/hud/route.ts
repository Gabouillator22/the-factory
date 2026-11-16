import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { xpToNext } from "../../../../lib/lifesium/ranks";
import { today } from "../../../../lib/lifesium/clock";

export const dynamic = "force-dynamic";

export async function GET() {
  const prisma = getPrisma();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [character, rivalEvents, habits, logs] = await Promise.all([
    prisma.lifeCharacter.upsert({ where: { id: "main" }, create: { id: "main", codename: "Gabriel", rankTitle: "Rookie" }, update: {} }),
    prisma.lifeRivalEvent.findMany({ where: { createdAt: { gte: weekAgo } }, select: { points: true } }),
    prisma.lifeHabit.findMany({ where: { active: true }, select: { id: true } }),
    prisma.lifeHabitLog.findMany({ where: { day: new Date(`${today()}T00:00:00Z`) }, select: { habitId: true } }),
  ]);
  const rivalPoints = rivalEvents.reduce((total, event) => total + event.points, 0);
  const heat = [3, 7, 12, 20, 30].filter((threshold) => rivalPoints >= threshold).length;
  const logged = new Set(logs.map((log) => log.habitId));
  const level = character.level;
  return NextResponse.json({
    character: { codename: character.codename, rankTitle: character.rankTitle, portraitUrl: character.portraitUrl, level, xp: character.xp, xpToNext: xpToNext(level), totalPoints: character.totalPoints },
    heat, rivalPoints,
    streaks: { done: habits.filter((habit) => logged.has(habit.id)).length, total: habits.length },
    cash: null,
  });
}

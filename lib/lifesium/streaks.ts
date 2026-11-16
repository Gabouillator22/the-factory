import { getPrisma } from "../prisma";
import { today } from "./clock";

export async function computeStreak(habitId: string) {
  const logs = await getPrisma().lifeHabitLog.findMany({ where: { habitId }, orderBy: { day: "desc" }, select: { day: true } });
  let streak = 0; let cursor = today();
  for (const log of logs) {
    const day = new Date(log.day).toISOString().slice(0, 10);
    if (day !== cursor) break;
    streak += 1;
    const next = new Date(`${cursor}T12:00:00Z`); next.setUTCDate(next.getUTCDate() - 1); cursor = next.toISOString().slice(0, 10);
  }
  return streak;
}

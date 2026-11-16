import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [cast, scores, events, mine] = await Promise.all([
    prisma.lifeCast.findMany({ where: { circle: "rival", active: true } }),
    prisma.lifeRivalScore.findMany(),
    prisma.lifeRivalEvent.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" } }),
    prisma.lifeXpEvent.findMany({ where: { createdAt: { gte: since } }, select: { pointsDelta: true } }),
  ]);
  const myPoints = mine.reduce((sum, row) => sum + row.pointsDelta, 0);
  return NextResponse.json({ myPoints, rivals: cast.map((person) => ({ key: person.key, name: person.name, portraitUrl: person.portraitUrl, totalPoints: scores.find((score) => score.rivalKey === person.key)?.points || 0, weekPoints: events.filter((event) => event.rivalKey === person.key).reduce((sum, event) => sum + event.points, 0), lastTaunt: events.find((event) => event.rivalKey === person.key) ? "A rival made a move this week." : "No move this week." })) });
}

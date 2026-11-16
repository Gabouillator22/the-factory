import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { today } from "../../../../../../lib/lifesium/clock";
import { awardXp } from "../../../../../../lib/lifesium/xp-engine";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json(); const prisma = getPrisma();
  const capture = await prisma.lifeCapture.findUnique({ where: { id: params.id } });
  if (!capture) return NextResponse.json({ error: "Capture not found" }, { status: 404 });
  if (Array.isArray(capture.usedFor) && capture.usedFor.length) return NextResponse.json({ error: "Capture already applied." }, { status: 409 });
  if (Number(capture.confidence) < 0.6) return NextResponse.json({ error: "Not clear enough to validate anything." }, { status: 422 });
  if (Date.now() - capture.takenAt.getTime() > 2 * 60 * 60 * 1000) return NextResponse.json({ error: "This capture is outside the 2-hour validation window." }, { status: 422 });
  const suggestions = (capture.analysis as any)?.suggestions || [];
  const requested = Array.isArray(body.suggestions) ? body.suggestions : [];
  const allowed = requested.filter((item: any) => suggestions.some((candidate: any) => candidate.type === item.type && (!candidate.id || candidate.id === item.id)));
  const applied: any[] = [];
  for (const item of allowed) if (item.type === "habit" && item.id) {
    const habit = await prisma.lifeHabit.findUnique({ where: { id: item.id } }); if (!habit) continue;
    try { const log = await prisma.lifeHabitLog.create({ data: { id: crypto.randomUUID(), habitId: habit.id, day: new Date(`${today()}T00:00:00Z`), captureId: capture.id, verified: true } }); await awardXp({ sourceType: "habit_log", sourceId: log.id, domain: habit.category, xpDelta: habit.xpPerCompletion, pointsDelta: habit.pointsPerCompletion, verified: true, reason: `Capture validated: ${habit.name}` }); applied.push({ type: "habit", id: log.id }); } catch {}
  }
  await prisma.lifeCapture.update({ where: { id: capture.id }, data: { usedFor: applied } });
  return NextResponse.json({ applied });
}

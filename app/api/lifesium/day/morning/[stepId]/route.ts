import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { dayKey, recalculateDay } from "../../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: { stepId: string } }) {
  const body = await request.json().catch(() => ({}));
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return NextResponse.json({ error: "This action takes no client-supplied score, date or completion time." }, { status: 400 });
  const prisma = getPrisma(), day = dayKey(), date = new Date(`${day}T00:00:00.000Z`);
  const step = await prisma.lifeMorningStep.findFirst({ where: { id: params.stepId, active: true } });
  if (!step) return NextResponse.json({ error: "Morning step not found." }, { status: 404 });
  const existing = await prisma.lifeMorningLog.findUnique({ where: { day_stepId: { day: date, stepId: step.id } } });
  if (existing) await prisma.lifeMorningLog.delete({ where: { id: existing.id } });
  else await prisma.lifeMorningLog.create({ data: { id: crypto.randomUUID(), day: date, stepId: step.id, doneAt: new Date() } });
  return NextResponse.json({ day: await recalculateDay(day) });
}

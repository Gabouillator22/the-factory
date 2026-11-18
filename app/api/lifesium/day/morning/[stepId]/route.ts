import { NextResponse } from "next/server";
import { dayKey, recalculateDay } from "../../../../../../lib/lifesium/day-service";
import { MissingIdempotencyKey, runIdempotently } from "../../../../../../lib/lifesium/idempotency";

export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: { stepId: string } }) {
  const body = await request.json().catch(() => ({}));
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return NextResponse.json({ error: "This action takes no client-supplied score, date or completion time." }, { status: 400 });
  const day = dayKey(), date = new Date(`${day}T00:00:00.000Z`);
  try {
    const result = await runIdempotently(request, async (tx) => {
      const step = await tx.lifeMorningStep.findFirst({ where: { id: params.stepId, active: true } });
      if (!step) throw new Error("Morning step not found.");
      const existing = await tx.lifeMorningLog.findUnique({ where: { day_stepId: { day: date, stepId: step.id } } });
      if (existing) return tx.lifeMorningLog.delete({ where: { id: existing.id } });
      return tx.lifeMorningLog.create({ data: { id: crypto.randomUUID(), day: date, stepId: step.id, doneAt: new Date() } });
    });
    return NextResponse.json({ log: result.result, replayed: result.replayed, day: await recalculateDay(day) });
  } catch (error) {
    if (error instanceof MissingIdempotencyKey) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Error && error.message === "Morning step not found.") return NextResponse.json({ error: error.message }, { status: 404 });
    throw error;
  }
}

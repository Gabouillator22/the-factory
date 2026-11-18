import { NextResponse } from "next/server";
import { dayKey } from "../../../../../../lib/lifesium/day-service";
import { MissingIdempotencyKey, runIdempotently } from "../../../../../../lib/lifesium/idempotency";

export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json().catch(() => ({}));
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return NextResponse.json({ error: "This action takes no client-supplied score or date." }, { status: 400 });
  const today = dayKey(), date = new Date(`${today}T00:00:00.000Z`);
  try {
    const result = await runIdempotently(request, async (tx) => {
      const action = await tx.lifeDayAction.findFirst({ where: { id: params.id, day: date } });
      if (!action) throw new Error("This action is not on today's list.");
      return tx.lifeDayAction.update({ where: { id: action.id }, data: { doneAt: action.doneAt ? null : new Date() } });
    });
    return NextResponse.json({ action: result.result, replayed: result.replayed });
  } catch (error) {
    if (error instanceof MissingIdempotencyKey) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Error && error.message.includes("not on today's list")) return NextResponse.json({ error: error.message }, { status: 404 });
    throw error;
  }
}

import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { dayKey, recalculateDay } from "../../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json().catch(() => ({}));
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return NextResponse.json({ error: "This action takes no client-supplied score or date." }, { status: 400 });
  const today = dayKey(), date = new Date(`${today}T00:00:00.000Z`), prisma = getPrisma();
  const action = await prisma.lifeDayAction.findFirst({ where: { id: params.id, day: date } });
  if (!action) return NextResponse.json({ error: "This action is not on today's list." }, { status: 404 });
  await prisma.lifeDayAction.update({ where: { id: action.id }, data: { doneAt: action.doneAt ? null : new Date() } });
  return NextResponse.json({ day: await recalculateDay(today) });
}

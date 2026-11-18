import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { dayKey, recalculateDay } from "../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return NextResponse.json({ error: "This action takes no client-supplied score or date." }, { status: 400 });
  const day = dayKey();
  await getPrisma().lifeDayPlan.upsert({ where: { day: new Date(`${day}T00:00:00.000Z`) }, create: { day: new Date(`${day}T00:00:00.000Z`), goalsReadAt: new Date() }, update: { goalsReadAt: new Date() } });
  return NextResponse.json({ day: await recalculateDay(day) });
}

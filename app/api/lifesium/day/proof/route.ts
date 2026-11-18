import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { dayKey, recalculateDay } from "../../../../../lib/lifesium/day-service";
import { MIN_CONFIDENCE } from "../../../../../lib/lifesium/vision";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.captureId !== "string") return NextResponse.json({ error: "Send one verified capture ID." }, { status: 400 });
  const prisma = getPrisma(), day = dayKey(), capture = await prisma.lifeCapture.findUnique({ where: { id: body.captureId } });
  if (!capture) return NextResponse.json({ error: "Capture not found." }, { status: 404 });
  if (capture.confidence < MIN_CONFIDENCE || dayKey(capture.takenAt) !== day) return NextResponse.json({ error: "Today's proof needs a current photo reviewed by the vision agent." }, { status: 422 });
  const existing = await prisma.lifeCapture.findFirst({ where: { dailyProof: true, takenAt: { gte: new Date(`${day}T00:00:00+07:00`), lt: new Date(`${new Date(new Date(`${day}T00:00:00+07:00`).getTime() + 86_400_000).toISOString().slice(0, 10)}T00:00:00+07:00`) } } });
  if (existing && existing.id !== capture.id) return NextResponse.json({ error: "Today's proof is already set." }, { status: 409 });
  await prisma.lifeCapture.update({ where: { id: capture.id }, data: { dailyProof: true } });
  return NextResponse.json({ day: await recalculateDay(day), captureId: capture.id });
}

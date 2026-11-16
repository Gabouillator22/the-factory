import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { startOfDay } from "../../../../lib/lifesium/clock";

export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const rows = await prisma.lifeCastChatter.findMany({ where: { day: startOfDay(), scheduledAt: { lte: new Date() } }, orderBy: { scheduledAt: "desc" }, take: 10 });
  const cast = await prisma.lifeCast.findMany({ where: { key: { in: [...new Set(rows.map((row) => row.speakerKey))] } }, select: { key: true, name: true, portraitUrl: true } });
  const byKey = new Map(cast.map((person) => [person.key, person]));
  return NextResponse.json(rows.map((row) => ({ ...row, speaker: byKey.get(row.speakerKey) || null })));
}

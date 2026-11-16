import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { today } from "../../../../lib/lifesium/clock";
import { runMorningProtocol } from "../../../../lib/lifesium/story";

export const dynamic = "force-dynamic";
export async function GET() {
  const day = today();
  const prisma = getPrisma();
  const run = await prisma.lifeProtocolRun.findUnique({ where: { day: new Date(`${day}T00:00:00Z`) } });
  const total = await prisma.lifeProtocolRun.count();
  return NextResponse.json({ day, complete: Boolean(run), total, deadline: "10:00" });
}
export async function POST() { return NextResponse.json(await runMorningProtocol()); }

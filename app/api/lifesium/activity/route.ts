import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return NextResponse.json(await getPrisma().lifeXpEvent.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 40 }));
}

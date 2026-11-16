import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const requestedDays = Number(new URL(request.url).searchParams.get("days") || 1);
  const days = Number.isFinite(requestedDays) ? Math.min(30, Math.max(1, Math.floor(requestedDays))) : 1;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return NextResponse.json(await getPrisma().lifeXpEvent.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, take: 500 }));
}

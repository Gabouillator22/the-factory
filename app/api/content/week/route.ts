import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const now = new Date();
  const day = now.getDay();
  const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((day + 6) % 7));
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const [planned, published, latest] = await Promise.all([
    prisma.piece.count({ where: { deletedAt: null, plannedPublishAt: { gte: start, lt: end }, status: { not: "posted" } } }),
    prisma.piece.count({ where: { deletedAt: null, publishedAt: { gte: start, lt: end } } }),
    prisma.piece.findFirst({ where: { deletedAt: null, publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, select: { id: true, title: true, publishedAt: true } }),
  ]);
  return NextResponse.json({ planned, published, latest });
}

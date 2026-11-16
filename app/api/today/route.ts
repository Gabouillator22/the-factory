import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const today = new Date().toISOString().slice(0, 10);
  const [brief, recycle, needsScript, readyToShoot, needsReview] =
    await Promise.all([
      prisma.setting.findUnique({ where: { key: `daily_brief_${today}` } }),
      prisma.recycleQueue.findMany({
        where: { status: "suggested" },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { piece: true },
      }),
      prisma.piece.count({
        where: { status: { in: ["idea", "backlog"] }, scripts: { none: {} } },
      }),
      prisma.piece.count({
        where: { status: { in: ["script_validated", "to_shoot"] } },
      }),
      prisma.piece.count({ where: { status: "in_review" } }),
    ]);
  return NextResponse.json({
    brief: brief?.value || null,
    recycle,
    attention: { needsScript, readyToShoot, needsReview },
  });
}

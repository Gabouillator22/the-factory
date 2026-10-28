import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const prisma = getPrisma(); const broadcast = await prisma.broadcast.findUnique({ where: { id: params.id } });
  if (!broadcast) return NextResponse.json({ error: "Broadcast not found" }, { status: 404 });
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const eligibleCount = await prisma.contact.count({ where: { channel: "instagram", optedOut: false, humanTakeover: false, lastInboundAt: { gte: cutoff } } });
  await prisma.broadcast.update({ where: { id: broadcast.id }, data: { eligibleCount } });
  return NextResponse.json({ eligibleCount, sent: false, simulator: true, note: "Preview only. No message was sent." });
}

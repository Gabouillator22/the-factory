import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const character = await prisma.lifeCharacter.upsert({ where: { id: "main" }, create: { id: "main", codename: "Gabriel", rankTitle: "Rookie" }, update: {} });
  const [events, badges, rivals] = await Promise.all([prisma.lifeXpEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 }), prisma.lifeBadgeAward.findMany({ orderBy: { awardedAt: "desc" } }), prisma.lifeRivalScore.findMany()]);
  const domains = events.reduce<Record<string, number>>((out, event) => { out[event.domain] = (out[event.domain] || 0) + event.pointsDelta; return out; }, {});
  return NextResponse.json({ character, domains, badges, rivals });
}

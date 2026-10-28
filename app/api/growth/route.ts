import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export async function GET() {
  const prisma = getPrisma(); const [contests, leaderboard, affiliates] = await Promise.all([
    prisma.contest.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.contact.findMany({ where: { points: { gt: 0 } }, orderBy: { points: "desc" }, take: 100, select: { id: true, username: true, name: true, points: true, referralCode: true } }),
    prisma.affiliate.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return NextResponse.json({ contests, leaderboard, affiliates });
}
export async function POST(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (body.action === "contest") {
    const name = String(body.name || "").trim(); if (!name) return NextResponse.json({ error: "Contest name is required." }, { status: 400 });
    const contest = await getPrisma().contest.create({ data: { id: randomUUID(), name: name.slice(0, 120), rules: body.rules || {}, prize: body.prize ? String(body.prize).slice(0, 250) : null, active: false } });
    return NextResponse.json({ contest }, { status: 201 });
  }
  if (body.action === "points") {
    const contactId = String(body.contactId || ""); const contestId = String(body.contestId || ""); const points = Math.max(1, Math.min(1000, Math.round(Number(body.points) || 0)));
    const ref = String(body.ref || "manual").slice(0, 120); const kind = String(body.kind || "manual").slice(0, 80);
    const prisma = getPrisma();
    try { await prisma.$transaction([prisma.pointsEvent.create({ data: { id: randomUUID(), contactId, contestId, points, ref, kind } }), prisma.contact.update({ where: { id: contactId }, data: { points: { increment: points } } })]); return NextResponse.json({ awarded: points }); }
    catch { return NextResponse.json({ error: "Contact or contest not found, or this reward was already recorded." }, { status: 400 }); }
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

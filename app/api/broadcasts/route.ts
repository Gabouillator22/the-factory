import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export async function GET() { const broadcasts = await getPrisma().broadcast.findMany({ orderBy: { createdAt: "desc" }, take: 100 }); return NextResponse.json({ broadcasts }); }
export async function POST(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const name = String(body.name || "").trim(); const text = String(body.text || "").trim();
  if (!name || !text) return NextResponse.json({ error: "Name and message are required." }, { status: 400 });
  const broadcast = await getPrisma().broadcast.create({ data: { id: randomUUID(), name: name.slice(0, 120), audience: body.audience || { recentInboundHours: 24 }, message: { text }, status: "draft" } });
  return NextResponse.json({ broadcast }, { status: 201 });
}

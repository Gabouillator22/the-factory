import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export async function POST(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const pieceId = String(body.pieceId || "");
  if (!pieceId) return NextResponse.json({ error: "A content piece is required." }, { status: 400 });
  const piece = await getPrisma().piece.findUnique({ where: { id: pieceId }, include: { cta: { include: { resource: true } } } });
  if (!piece || piece.deletedAt) return NextResponse.json({ error: "Content piece not found." }, { status: 404 });
  const cta = piece.cta;
  const keyword = String(cta?.keyword || "").trim();
  const resourceUrl = String(cta?.resource?.url || cta?.destination || "").trim();
  if (!cta || !keyword || !resourceUrl) return NextResponse.json({ error: "Link a comment keyword CTA and a resource URL to this piece first." }, { status: 422 });

  const prisma = getPrisma();
  const existing = await prisma.automation.findFirst({ where: { pieceId, ctaId: cta.id, status: { not: "archived" } }, orderBy: { updatedAt: "desc" } });
  if (existing) return NextResponse.json({ automation: existing, reused: true });

  const automation = await prisma.automation.create({ data: {
    id: randomUUID(), name: `Comment ${keyword} → ${piece.title || "resource"}`.slice(0, 120), channel: "instagram", status: "draft",
    triggerType: "comment_keyword", triggerConfig: { keywords: [keyword], match: "contains", mediaIds: [], scopeNote: piece.postUrl ? "Add the published media ID before activating this draft." : "This draft is not scoped to a published post yet." },
    flow: { nodes: [
      { id: "private-reply", type: "message", position: { x: 360, y: 160 }, data: { label: "Send the promised resource", text: `Here’s the resource I mentioned: ${resourceUrl}` } },
      { id: "end", type: "end", position: { x: 680, y: 160 }, data: { label: "End" } },
    ], edges: [{ id: "resource-end", source: "private-reply", target: "end" }] },
    ctaId: cta.id, pieceId, followerGate: true,
  } });
  return NextResponse.json({ automation, reused: false, requiresReview: true, note: "Draft only. Scope it to the correct published post and test in the simulator before activating." }, { status: 201 });
}

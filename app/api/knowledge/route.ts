import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  const docs = await getPrisma().knowledgeDoc.findMany({ where: { ...(request.nextUrl.searchParams.get("all") === "1" ? {} : { active: true }), ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] } : {}) }, orderBy: { createdAt: "desc" }, take: 200 });
  return NextResponse.json({ documents: docs });
}

export async function POST(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const title = String(body.title || "").trim(); const content = String(body.content || "").trim();
  if (!title || !content) return NextResponse.json({ error: "A title and source text are required." }, { status: 400 });
  const document = await getPrisma().knowledgeDoc.create({ data: { id: randomUUID(), title: title.slice(0, 180), content, sourceUrl: body.sourceUrl ? String(body.sourceUrl).slice(0, 2000) : null, active: true } });
  return NextResponse.json({ document }, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body.id || typeof body.active !== "boolean") return NextResponse.json({ error: "Document id and active state are required." }, { status: 400 });
  const document = await getPrisma().knowledgeDoc.update({ where: { id: String(body.id) }, data: { active: body.active } });
  return NextResponse.json({ document });
}

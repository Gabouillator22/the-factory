import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export async function GET(request: NextRequest) {
  const prisma = getPrisma(); const query = request.nextUrl.searchParams.get("q")?.trim(); const channel = request.nextUrl.searchParams.get("channel");
  const where: any = { ...(channel ? { channel } : {}), ...(query ? { OR: [{ username: { contains: query, mode: "insensitive" } }, { name: { contains: query, mode: "insensitive" } }, { email: { contains: query, mode: "insensitive" } }, { externalId: { contains: query } }] } : {}) };
  if (request.nextUrl.searchParams.get("export") === "csv") {
    const rows = await prisma.contact.findMany({ where, orderBy: { createdAt: "desc" }, take: 10000 });
    const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = ["id,channel,username,name,email,phone,tags,points,created_at", ...rows.map((row) => [row.id,row.channel,row.username,row.name,row.email,row.phone,row.tags.join("|"),row.points,row.createdAt.toISOString()].map(quote).join(","))].join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=the-factory-contacts.csv" } });
  }
  const [contacts, total] = await Promise.all([prisma.contact.findMany({ where, orderBy: { lastInboundAt: "desc" }, take: 150 }), prisma.contact.count({ where })]);
  return NextResponse.json({ contacts, total });
}

export async function PATCH(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const id = String(body.id || ""); if (!id) return NextResponse.json({ error: "Contact id is required." }, { status: 400 });
  const data: any = {};
  if (typeof body.humanTakeover === "boolean") data.humanTakeover = body.humanTakeover;
  if (typeof body.optedOut === "boolean") data.optedOut = body.optedOut;
  if (typeof body.trustScore === "number") data.trustScore = Math.max(0, Math.min(100, Math.round(body.trustScore)));
  if (Array.isArray(body.tags)) data.tags = body.tags.filter((tag: any) => typeof tag === "string").slice(0, 50);
  if (body.customFields && typeof body.customFields === "object") data.customFields = body.customFields;
  try { const contact = await getPrisma().contact.update({ where: { id }, data }); return NextResponse.json({ contact }); }
  catch { return NextResponse.json({ error: "Contact not found." }, { status: 404 }); }
}

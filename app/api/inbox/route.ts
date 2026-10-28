import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";
import { queueInstagramMessage } from "../../../lib/dm/instagram";

export async function GET(request: NextRequest) {
  const prisma = getPrisma(); const contactId = request.nextUrl.searchParams.get("contactId");
  if (contactId) {
    const [contact, messages] = await Promise.all([prisma.contact.findUnique({ where: { id: contactId } }), prisma.dmMessage.findMany({ where: { contactId }, orderBy: { createdAt: "asc" }, take: 300 })]);
    return contact ? NextResponse.json({ contact, messages }) : NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }
  const contacts = await prisma.contact.findMany({ where: { optedOut: false }, orderBy: { lastInboundAt: "desc" }, take: 100 });
  const lastMessages = contacts.length ? await prisma.dmMessage.findMany({ where: { contactId: { in: contacts.map((contact) => contact.id) } }, orderBy: { createdAt: "desc" }, take: contacts.length * 2 }) : [];
  const latest = new Map<string, any>(); for (const message of lastMessages) if (!latest.has(message.contactId)) latest.set(message.contactId, message);
  return NextResponse.json({ conversations: contacts.map((contact) => ({ contact, lastMessage: latest.get(contact.id) || null })), total: await prisma.contact.count() });
}

export async function POST(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const text = String(body.text || "").trim(); if (!text || text.length > 2000) return NextResponse.json({ error: "Reply must contain 1–2000 characters." }, { status: 400 });
  try { const result = await queueInstagramMessage({ contactId: String(body.contactId), text, humanReply: true }); return NextResponse.json(result, { status: 202 }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not queue reply" }, { status: 400 }); }
}

import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getPrisma } from "../../../../lib/prisma";
import { cronError } from "../../../../lib/cron";
import { sendInstagramMessage } from "../../../../lib/dm/instagram";

export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma();
  const queue = await prisma.outboundQueue.findMany({ where: { status: "pending", notBefore: { lte: new Date() } }, orderBy: { createdAt: "asc" }, take: 30 });
  let processed = 0; let sent = 0; let simulated = 0; let blocked = 0;
  for (const item of queue) {
    const claim = await prisma.outboundQueue.updateMany({ where: { id: item.id, status: "pending" }, data: { status: "processing", attempts: { increment: 1 } } });
    if (!claim.count) continue;
    const payload = item.payload as any;
    const messageId = String(payload.messageId || "");
    try {
      const contact = await prisma.contact.findUnique({ where: { id: item.contactId } });
      if (!contact || item.channel !== "instagram") throw new Error("Unsupported channel or missing contact");
      const recent = await prisma.dmMessage.count({ where: { direction: "outbound", status: "sent", createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } });
      if (recent >= 180) {
        await prisma.outboundQueue.update({ where: { id: item.id }, data: { status: "pending", notBefore: new Date(Date.now() + 60 * 60 * 1000), lastError: "Hourly safety cap reached" } });
        continue;
      }
      const result = await sendInstagramMessage(contact, payload);
      await prisma.$transaction([
        prisma.dmMessage.update({ where: { id: messageId }, data: { status: result.status, externalMessageId: result.externalId || undefined, error: result.status === "simulated" ? result.reason : null } }),
        prisma.outboundQueue.update({ where: { id: item.id }, data: { status: result.status === "sent" ? "sent" : "simulated", lastError: result.status === "simulated" ? result.reason : null } }),
      ]);
      if (result.status === "sent") sent++; else simulated++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Delivery failed";
      const retryable = !/window has expired|opted out|takeover|Unsupported channel|missing contact/i.test(message);
      await prisma.$transaction([
        prisma.outboundQueue.update({ where: { id: item.id }, data: { status: retryable && item.attempts < 3 ? "pending" : "blocked", notBefore: new Date(Date.now() + Math.min(60, 2 ** item.attempts) * 60_000), lastError: message } }),
        ...(messageId ? [prisma.dmMessage.updateMany({ where: { id: messageId }, data: { status: retryable && item.attempts < 3 ? "retrying" : "blocked", error: message } })] : []),
      ]);
      blocked++;
    }
    processed++;
  }
  return NextResponse.json({ processed, sent, simulated, blocked, simulatorOnly: process.env.META_DM_LIVE !== "true", runId: randomUUID() });
}

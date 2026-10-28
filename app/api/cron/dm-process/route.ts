import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { cronError } from "../../../../lib/cron";
import { processInstagramEvent, resumeDelayedConversationStates } from "../../../../lib/dm/engine";

export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma();
  const events = await prisma.webhookEvent.findMany({ where: { source: "instagram", status: "received" }, orderBy: { receivedAt: "asc" }, take: 50 });
  let processed = 0; let failed = 0;
  for (const event of events) {
    const claim = await prisma.webhookEvent.updateMany({ where: { id: event.id, status: "received" }, data: { status: "processing" } });
    if (!claim.count) continue;
    try { await processInstagramEvent(event); await prisma.webhookEvent.update({ where: { id: event.id }, data: { status: "processed", processedAt: new Date(), error: null } }); processed++; }
    catch (error) { await prisma.webhookEvent.update({ where: { id: event.id }, data: { status: "failed", error: error instanceof Error ? error.message.slice(0, 1000) : "Unknown event failure" } }); failed++; }
  }
  const delayed = await resumeDelayedConversationStates(50);
  return NextResponse.json({ processed, failed, received: events.length, delayed });
}

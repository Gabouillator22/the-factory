import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { verifyMetaWebhookSignature } from "../../../../lib/dm/webhook-signature";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");
  if (mode === "subscribe" && process.env.META_WEBHOOK_VERIFY_TOKEN && token === process.env.META_WEBHOOK_VERIFY_TOKEN && challenge) return new Response(challenge, { status: 200 });
  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) return NextResponse.json({ error: "Webhook signing is not configured" }, { status: 503 });
  const raw = Buffer.from(await request.arrayBuffer());
  const supplied = request.headers.get("x-hub-signature-256") || "";
  if (!verifyMetaWebhookSignature(raw, supplied, appSecret)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let payload: any;
  try { payload = JSON.parse(raw.toString("utf8")); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const prisma = getPrisma();
  let accepted = 0;
  for (const entry of Array.isArray(payload.entry) ? payload.entry : []) {
    const changes = [...(entry.changes || []), ...(entry.messaging || []).map((message: any) => ({ field: "messages", value: message }))];
    for (const change of changes) {
      const providerId = change?.value?.id || change?.value?.mid || change?.value?.message?.mid;
      // Some comment/reaction webhook shapes omit an event ID. Hash the exact event
      // content rather than adding Date.now(), so Meta retries remain idempotent.
      const externalId = String(providerId || createHash("sha256").update(JSON.stringify(change)).digest("hex"));
      try {
        await prisma.webhookEvent.create({ data: { id: randomUUID(), source: "instagram", externalId, payload: change as any, status: "received" } });
        accepted++;
      } catch (error: any) {
        if (error?.code !== "P2002") throw error;
      }
    }
  }
  // Durable event receipt is acknowledged quickly. A worker processes received events separately.
  return NextResponse.json({ received: true, accepted });
}

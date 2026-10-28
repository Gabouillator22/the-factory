import { randomUUID } from "node:crypto";
import { getPrisma } from "../prisma";

export type InstagramSendMode = "message" | "private_reply" | "public_comment_reply";

export async function queueInstagramMessage(input: { contactId: string; text: string; automationId?: string; mode?: InstagramSendMode; commentId?: string; commentAt?: Date; aiGenerated?: boolean; humanReply?: boolean }) {
  const prisma = getPrisma();
  const contact = await prisma.contact.findUnique({ where: { id: input.contactId } });
  if (!contact || contact.channel !== "instagram") throw new Error("Instagram contact not found");
  if (contact.optedOut) throw new Error("Contact has opted out");
  if (contact.humanTakeover && !input.humanReply) throw new Error("Human takeover is active");
  const id = randomUUID();
  const mode = input.mode || "message";
  const payload = { text: input.text, mode, commentId: input.commentId || null, commentAt: input.commentAt?.toISOString() || null, humanReply: Boolean(input.humanReply) };
  await prisma.$transaction([
    prisma.dmMessage.create({ data: { id, contactId: contact.id, direction: "outbound", channel: "instagram", text: input.text, payload, automationId: input.automationId, aiGenerated: input.aiGenerated || false, status: "queued" } }),
    prisma.outboundQueue.create({ data: { id: randomUUID(), contactId: contact.id, channel: "instagram", payload: { ...payload, messageId: id, automationId: input.automationId || null, aiGenerated: Boolean(input.aiGenerated) }, notBefore: new Date(), status: "pending" } }),
  ]);
  return { id, status: "queued" as const };
}

export async function sendInstagramMessage(contact: { externalId: string; lastInboundAt: Date | null; optedOut: boolean; humanTakeover: boolean }, payload: { text: string; mode?: InstagramSendMode; commentId?: string | null; commentAt?: string | null; humanReply?: boolean }) {
  if (contact.optedOut) throw new Error("Contact has opted out");
  if (contact.humanTakeover && !payload.humanReply) throw new Error("Human takeover is active");
  const mode = payload.mode || "message";
  const windowStart = mode === "private_reply" && payload.commentAt ? new Date(payload.commentAt) : contact.lastInboundAt;
  const age = windowStart ? Date.now() - windowStart.getTime() : Infinity;
  if (mode === "private_reply") {
    if (!payload.commentId || age > 7 * 24 * 60 * 60 * 1000) throw new Error("Instagram private reply window has expired");
  } else if (age > 24 * 60 * 60 * 1000) {
    throw new Error("Instagram messaging window has expired; an inbound message is required");
  }

  const setting = await getPrisma().setting.findUnique({ where: { key: "instagram_token" } });
  const token = setting?.value as any;
  if (process.env.META_DM_LIVE !== "true") return { status: "simulated" as const, reason: "Live Instagram delivery is disabled. No message was sent." };
  if (!token?.accessToken || !token?.igUserId) throw new Error("Instagram is not connected");

  const endpoint = mode === "private_reply"
    ? `https://graph.instagram.com/v22.0/${encodeURIComponent(token.igUserId)}/messages`
    : `https://graph.instagram.com/v22.0/${encodeURIComponent(token.igUserId)}/messages`;
  const body = mode === "private_reply"
    ? { recipient: { comment_id: payload.commentId }, message: { text: payload.text } }
    : { recipient: { id: contact.externalId }, message: { text: payload.text } };
  const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error?.message || `Instagram send failed (${response.status})`);
  return { status: "sent" as const, externalId: result.message_id || null };
}

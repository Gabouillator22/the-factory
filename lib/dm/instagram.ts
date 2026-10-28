import { randomUUID } from "node:crypto";
import { getPrisma } from "../prisma";
import { canSendInstagramMessage } from "./events";

export type InstagramSendMode = "message" | "private_reply" | "public_comment_reply";

export async function queueInstagramMessage(input: { contactId: string; text: string; automationId?: string; mode?: InstagramSendMode; commentId?: string; commentAt?: Date; aiGenerated?: boolean; humanReply?: boolean; quickReplies?: Array<{ title: string; payload: string }> }) {
  const prisma = getPrisma();
  const contact = await prisma.contact.findUnique({ where: { id: input.contactId } });
  if (!contact || contact.channel !== "instagram") throw new Error("Instagram contact not found");
  if (contact.optedOut) throw new Error("Contact has opted out");
  if (contact.humanTakeover && !input.humanReply) throw new Error("Human takeover is active");
  const id = randomUUID();
  const mode = input.mode || "message";
  const payload = { text: input.text, mode, commentId: input.commentId || null, commentAt: input.commentAt?.toISOString() || null, humanReply: Boolean(input.humanReply), quickReplies: input.quickReplies?.slice(0, 13) || [] };
  await prisma.$transaction([
    prisma.dmMessage.create({ data: { id, contactId: contact.id, direction: "outbound", channel: "instagram", text: input.text, payload, automationId: input.automationId, aiGenerated: input.aiGenerated || false, status: "queued" } }),
    prisma.outboundQueue.create({ data: { id: randomUUID(), contactId: contact.id, channel: "instagram", payload: { ...payload, messageId: id, automationId: input.automationId || null, aiGenerated: Boolean(input.aiGenerated) }, notBefore: new Date(), status: "pending" } }),
  ]);
  return { id, status: "queued" as const };
}

export async function sendInstagramMessage(contact: { externalId: string; lastInboundAt: Date | null; optedOut: boolean; humanTakeover: boolean }, payload: { text: string; mode?: InstagramSendMode; commentId?: string | null; commentAt?: string | null; humanReply?: boolean; quickReplies?: Array<{ title: string; payload: string }> }) {
  const mode = payload.mode || "message";
  const eligibility = canSendInstagramMessage({ optedOut: contact.optedOut, humanTakeover: contact.humanTakeover, humanReply: payload.humanReply, mode, lastInboundAt: contact.lastInboundAt, commentAt: payload.commentAt ? new Date(payload.commentAt) : null, commentId: payload.commentId });
  if (!eligibility.allowed) throw new Error(eligibility.reason);

  const setting = await getPrisma().setting.findUnique({ where: { key: "instagram_token" } });
  const token = setting?.value as any;
  if (process.env.META_DM_LIVE !== "true") return { status: "simulated" as const, reason: "Live Instagram delivery is disabled. No message was sent." };
  if (!token?.accessToken || !token?.igUserId) throw new Error("Instagram is not connected");

  const endpoint = mode === "public_comment_reply"
    ? `https://graph.instagram.com/v22.0/${encodeURIComponent(payload.commentId!)}/replies`
    : `https://graph.instagram.com/v22.0/${encodeURIComponent(token.igUserId)}/messages`;
  const message: Record<string, unknown> = { text: payload.text };
  if (payload.quickReplies?.length) message.quick_replies = payload.quickReplies.slice(0, 13).map((reply) => ({ content_type: "text", title: reply.title.slice(0, 20), payload: reply.payload.slice(0, 1000) }));
  const body = mode === "private_reply"
    ? { recipient: { comment_id: payload.commentId }, message }
    : mode === "public_comment_reply"
      ? { message: payload.text }
      : { recipient: { id: contact.externalId }, message };
  const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json();
  if (!response.ok || result.error) {
    const code = result.error?.code;
    const reason = code === 190 ? "Instagram access token expired; reconnect the account" :
      code === 10 || code === 200 ? "Instagram permission is missing for this action" :
      code === 551 ? "Instagram cannot deliver to this user" :
      code === 2534022 ? "Instagram messaging window has expired" :
      result.error?.message || `Instagram send failed (${response.status})`;
    throw new Error(reason);
  }
  return { status: "sent" as const, externalId: result.message_id || null };
}

async function instagramToken() {
  const saved = await getPrisma().setting.findUnique({ where: { key: "instagram_token" } });
  const token = saved?.value as any;
  if (!token?.accessToken || !token?.igUserId) throw new Error("Instagram is not connected");
  return token as { accessToken: string; igUserId: string };
}

export async function getInstagramUserProfile(igsid: string) {
  const token = await instagramToken();
  const url = new URL(`https://graph.instagram.com/v22.0/${encodeURIComponent(igsid)}`);
  url.searchParams.set("fields", "is_user_follow_business,username,name,profile_pic");
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" });
  const body = await response.json();
  if (!response.ok || body.error) throw new Error(body.error?.message || "Could not verify Instagram follower status");
  return { isFollower: typeof body.is_user_follow_business === "boolean" ? body.is_user_follow_business : null, username: body.username || null, name: body.name || null, avatarUrl: body.profile_pic || null };
}

export async function resolveInstagramMediaIdFromPermalink(permalink: string) {
  const token = await instagramToken();
  const response = await fetch(`https://graph.instagram.com/v22.0/${encodeURIComponent(token.igUserId)}/media?fields=id,permalink&limit=100`, { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" });
  const body = await response.json();
  if (!response.ok || body.error) throw new Error(body.error?.message || "Could not resolve Instagram media permalink");
  const match = (Array.isArray(body.data) ? body.data : []).find((media: any) => media.permalink === permalink);
  return match?.id ? String(match.id) : null;
}

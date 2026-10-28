export type InstagramEventKind = "comment" | "dm" | "postback" | "story_reply" | "story_mention" | "share" | "referral" | "reaction";

export type NormalizedInstagramEvent = {
  kind: InstagramEventKind;
  senderId: string;
  username?: string;
  text: string;
  timestamp: Date;
  externalId: string;
  commentId?: string;
  mediaId?: string;
  referralCode?: string;
  payload: Record<string, unknown>;
};

export function normalizeMatchText(value: unknown): string {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim().replace(/\s+/g, " ");
}

function dateFrom(value: unknown, fallback: Date): Date {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  const date = new Date(numeric < 10_000_000_000 ? numeric * 1000 : numeric);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

/** Normalize Instagram Graph webhook `changes` and `messaging` entries without guessing event content. */
export function normalizeInstagramEvent(change: any, fallbackDate = new Date()): NormalizedInstagramEvent | null {
  const field = normalizeMatchText(change?.field).replace(/ /g, "_");
  const value = change?.value ?? {};
  const message = value.message ?? value;
  const sender = value.from ?? value.sender ?? message.from ?? message.sender ?? {};
  const senderId = String(sender.id ?? "").trim();
  if (!senderId) return null;

  const postback = message.postback ?? value.postback;
  const referral = message.referral ?? value.referral;
  const reaction = message.reaction ?? value.reaction;
  const attachments = Array.isArray(message.attachments) ? message.attachments : [];
  const storyMention = attachments.some((item: any) => item?.type === "story_mention");
  const share = attachments.some((item: any) => item?.type === "share");
  const storyReply = Boolean(message.reply_to?.story || value.reply_to?.story || message.reply_to?.story_id);

  let kind: InstagramEventKind;
  if (field.includes("comment")) kind = "comment";
  else if (postback) kind = "postback";
  else if (referral || field.includes("referral")) kind = "referral";
  else if (reaction || field.includes("reaction")) kind = "reaction";
  else if (storyMention) kind = "story_mention";
  else if (storyReply) kind = "story_reply";
  else if (share) kind = "share";
  else if (field.includes("message") || message.text || attachments.length) kind = "dm";
  else return null;

  const text = String(postback?.payload ?? referral?.ref ?? message.text ?? value.text ?? postback?.title ?? "").trim();
  const externalId = String(message.mid ?? value.id ?? postback?.mid ?? change?.externalId ?? "").trim();
  return {
    kind,
    senderId,
    username: sender.username ? String(sender.username) : undefined,
    text,
    timestamp: dateFrom(value.timestamp ?? message.timestamp, fallbackDate),
    externalId,
    commentId: kind === "comment" ? String(value.id ?? "") || undefined : undefined,
    mediaId: String(value.media?.id ?? value.media_id ?? message.reply_to?.story?.id ?? "") || undefined,
    referralCode: String(referral?.ref ?? "") || undefined,
    payload: change as Record<string, unknown>,
  };
}

export function matchesInstagramTrigger(automation: { triggerType: string; triggerConfig: unknown }, event: NormalizedInstagramEvent): boolean {
  const type = normalizeMatchText(automation.triggerType).replace(/[ -]+/g, "_");
  const config = (automation.triggerConfig && typeof automation.triggerConfig === "object" ? automation.triggerConfig : {}) as Record<string, any>;
  const aliases: Record<string, InstagramEventKind[]> = {
    comment_keyword: ["comment"], comment: ["comment"],
    dm_keyword: ["dm"], keyword: ["dm"], any_dm: ["dm"], message: ["dm"],
    story_reply: ["story_reply"], story_mention: ["story_mention"], share: ["share"],
    referral: ["referral"], reaction: ["reaction"], postback: ["postback"],
  };
  const supportedKinds = aliases[type];
  if (!supportedKinds?.includes(event.kind)) return false;

  const mediaIds = Array.isArray(config.mediaIds) ? config.mediaIds.map(String) : [];
  if (mediaIds.length && (!event.mediaId || !mediaIds.includes(event.mediaId))) return false;

  const keywords = (Array.isArray(config.keywords) ? config.keywords : config.keyword ? [config.keyword] : [])
    .map(normalizeMatchText).filter(Boolean);
  if (!keywords.length) return true;
  const text = normalizeMatchText(event.text);
  const exact = normalizeMatchText(config.match) === "exact";
  return keywords.some((keyword) => exact ? text === keyword : text.includes(keyword));
}

export function canSendInstagramMessage(input: {
  optedOut?: boolean;
  humanTakeover?: boolean;
  humanReply?: boolean;
  mode?: "message" | "private_reply" | "public_comment_reply";
  lastInboundAt?: Date | null;
  commentAt?: Date | null;
  commentId?: string | null;
  now?: Date;
}): { allowed: true } | { allowed: false; reason: string } {
  if (input.optedOut) return { allowed: false, reason: "Contact has opted out" };
  if (input.humanTakeover && !input.humanReply) return { allowed: false, reason: "Human takeover is active" };
  const now = input.now ?? new Date();
  if (input.mode === "private_reply" || input.mode === "public_comment_reply") {
    if (!input.commentId) return { allowed: false, reason: "A comment ID is required for a comment reply" };
    if (input.mode === "public_comment_reply") return { allowed: true };
    const age = input.commentAt ? now.getTime() - input.commentAt.getTime() : Infinity;
    return age >= 0 && age <= 7 * 24 * 60 * 60 * 1000
      ? { allowed: true }
      : { allowed: false, reason: "Instagram private reply window has expired" };
  }
  const age = input.lastInboundAt ? now.getTime() - input.lastInboundAt.getTime() : Infinity;
  return age >= 0 && age <= 24 * 60 * 60 * 1000
    ? { allowed: true }
    : { allowed: false, reason: "Instagram messaging window has expired; an inbound message is required" };
}

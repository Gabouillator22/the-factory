import * as webpush from "web-push";
import { getPrisma } from "../prisma";
import { timezone } from "./clock";

let configured: boolean | null = null;
export function pushConfigured() {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@localhost", pub, priv);
  return (configured = true);
}
export function publicKey() { return process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null; }

export type PushMessage = { title: string; body?: string; url?: string; tag?: string; icon?: string };

/** Sends to every subscribed device. Expired subscriptions are removed. A push failure never throws to the caller. */
export async function sendPush(message: PushMessage) {
  if (!pushConfigured()) return { sent: 0, skipped: "not_configured" as const };
  const prisma = getPrisma();
  const subs = await prisma.lifePushSubscription.findMany();
  let sent = 0;
  await Promise.all(subs.map(async (sub) => {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys as any }, JSON.stringify(message), { TTL: 3600 });
      sent += 1;
    } catch (error: any) {
      if (error?.statusCode === 404 || error?.statusCode === 410) await prisma.lifePushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
    }
  }));
  return { sent };
}

function localHour(date = new Date()) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone(), hour: "2-digit", hour12: false }).format(date));
}
/** Quiet hours 21:00 to 06:00 local (Gabriel sleeps at 21:00). */
export function inQuietHours(date = new Date()) { const h = localHour(date); return h >= 21 || h < 6; }

const CRITICAL = new Set<string>(["cast_call", "level_up", "daily_wake"]);
const LABELS: Record<string, string> = { cast_call: "Incoming call", mission_proposed: "New mission", cast_message: "Message", level_up: "LEVEL UP", news_breaking: "Breaking", streak_risk: "Streak check", weekly_bulletin: "The Weekly", morning_brief: "Morning brief", daily_wake: "Morning is open", plan_tomorrow: "Plan tomorrow's five", five_left: "Today's five" };
const URLS: Record<string, string> = { cast_call: "/missions", mission_proposed: "/missions", cast_message: "/cast", level_up: "/character", news_breaking: "/newsroom", weekly_bulletin: "/news", morning_brief: "/today", daily_wake: "/today?sheet=morning", plan_tomorrow: "/today?sheet=five&tab=tomorrow", five_left: "/today?sheet=five" };

/** Pushes notifications created since the last cursor. Held during quiet hours (except critical kinds), then delivered together. */
export async function deliverNewNotifications() {
  if (!pushConfigured()) return { delivered: 0, skipped: "not_configured" };
  const prisma = getPrisma();
  const cursorRow = await prisma.setting.findUnique({ where: { key: "push_cursor" } });
  const cursor = cursorRow?.value && typeof cursorRow.value === "string" ? new Date(cursorRow.value) : new Date(Date.now() - 10 * 60_000);
  const items = await prisma.notification.findMany({ where: { createdAt: { gt: cursor }, readAt: null }, orderBy: { createdAt: "asc" }, take: 30 });
  const quiet = inQuietHours();
  const deliver = items.filter((item) => !quiet || CRITICAL.has(item.kind));
  const held = items.filter((item) => quiet && !CRITICAL.has(item.kind));
  let next = cursor;
  for (const item of items) { if (held.length && quiet && !CRITICAL.has(item.kind)) break; next = item.createdAt; }
  if (!held.length && items.length) next = items[items.length - 1].createdAt;
  if (deliver.length > 3) {
    await sendPush({ title: `${deliver.length} new updates`, body: deliver.slice(0, 3).map((i) => String((i.payload as any)?.title || LABELS[i.kind] || i.kind)).join(" · "), url: "/today", tag: "lyfe-digest" });
  } else {
    for (const item of deliver) {
      const p = (item.payload || {}) as Record<string, unknown>;
      await sendPush({ title: String(p.title || LABELS[item.kind] || item.kind.replaceAll("_", " ")), body: String(p.message || p.brief || ""), url: URLS[item.kind] || "/today", tag: `lyfe-${item.kind}` });
    }
  }
  if (next.getTime() !== cursor.getTime()) await prisma.setting.upsert({ where: { key: "push_cursor" }, create: { key: "push_cursor", value: next.toISOString() }, update: { value: next.toISOString() } });
  return { delivered: deliver.length, held: held.length };
}

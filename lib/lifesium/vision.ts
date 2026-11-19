import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPrisma } from "../prisma";
import { callLlm } from "../llm/call";
import { today, timezone } from "./clock";
import { captureCategoryAllows, type CaptureCategory } from "./capture-policy";

export const CAPTURE_WINDOW_MS = 2 * 60 * 60 * 1000;
export const MIN_CONFIDENCE = 0.6;
export const CAPTURE_KINDS = ["meal", "gym", "cardio", "scale", "sleep", "sun", "desk", "receipt", "place", "mirror", "bed", "book", "other"] as const;

export type Suggestion = { type: "habit" | "mission"; id: string; label: string; confidence: number };
export type VisionResult = { kind: string; confidence: number; extracted: Record<string, unknown>; suggestions: Suggestion[]; flags: string[]; error?: string };

export const MAX_IMAGE_BYTES = 1_500_000;
const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/webp": (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
};
/** Photos arrive as a file, are checked by content (not by the declared type) and stay in our own database. */
export function validateImage(bytes: Buffer, mime: string) {
  if (!MAGIC[mime]) return { ok: false as const, status: 400, error: "Use a JPEG, PNG or WebP photo." };
  if (!bytes.length) return { ok: false as const, status: 400, error: "The photo is empty." };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false as const, status: 413, error: "The photo is too large. It is compressed automatically; try again." };
  if (!MAGIC[mime](bytes)) return { ok: false as const, status: 400, error: "This file is not a valid photo." };
  return { ok: true as const };
}
export const toDataUrl = (bytes: Buffer, mime: string) => `data:${mime};base64,${bytes.toString("base64")}`;

const clamp = (n: unknown) => { const v = Number(n); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; };

/** Turns raw model output into a result that only references habits and missions that are really open. Pure, unit-testable. */
export function sanitizeVision(raw: unknown, ctx: { habits: { id: string; name: string }[]; missions: { id: string; title: string }[] }, hintKind?: string): VisionResult {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const flags = Array.isArray(o.flags) ? o.flags.filter((f: unknown) => typeof f === "string").slice(0, 8) : [];
  let confidence = clamp(o.confidence);
  if (flags.some((f: string) => ["screenshot", "date_mismatch", "stock_photo"].includes(f))) confidence = Math.min(confidence, 0.5);
  const kind = hintKind && (CAPTURE_KINDS as readonly string[]).includes(hintKind) ? hintKind : (CAPTURE_KINDS as readonly string[]).includes(o.kind) ? o.kind : "other";
  const habits = new Map(ctx.habits.map((h) => [h.id, h.name]));
  const missions = new Map(ctx.missions.map((m) => [m.id, m.title]));
  const suggestions: Suggestion[] = [];
  for (const item of Array.isArray(o.suggestions) ? o.suggestions : []) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "");
    if (item.type === "habit" && habits.has(id)) suggestions.push({ type: "habit", id, label: habits.get(id)!, confidence: Math.min(confidence, clamp(item.confidence ?? confidence)) });
    if (item.type === "mission" && missions.has(id)) suggestions.push({ type: "mission", id, label: missions.get(id)!, confidence: Math.min(confidence, clamp(item.confidence ?? confidence)) });
  }
  return { kind, confidence, extracted: o.extracted && typeof o.extracted === "object" ? o.extracted : {}, suggestions, flags };
}

async function context(missionId?: string | null, category?: CaptureCategory, habitId?: string | null) {
  const prisma = getPrisma();
  const day = new Date(`${today()}T00:00:00Z`);
  const [habits, logs, missions] = await Promise.all([
    prisma.lifeHabit.findMany({ where: { active: true, ...(habitId ? { id: habitId } : {}) }, select: { id: true, name: true, category: true, proof: true } }),
    prisma.lifeHabitLog.findMany({ where: { day }, select: { habitId: true } }),
    prisma.lifeMission.findMany({ where: { status: "active", ...(missionId ? { id: missionId } : {}) }, select: { id: true, title: true, proof: true, domain: true, mapType: true } }),
  ]);
  const done = new Set(logs.map((l) => l.habitId));
  const openHabits = habits.filter((h) => !done.has(h.id));
  if (missionId) return { habits: [], missions };
  if (habitId) return { habits: openHabits, missions: [] };
  if (!category) return { habits: openHabits, missions };
  return {
    habits: openHabits.filter((h) => captureCategoryAllows(category, { type: "habit", category: h.category, title: h.name })),
    missions: missions.filter((m) => captureCategoryAllows(category, { type: "mission", domain: m.domain, title: m.title })),
  };
}

export async function analyzeCapture(input: { imageUrl: string; takenAt: Date; hintKind?: string; category?: CaptureCategory; phase?: string; missionId?: string | null; habitId?: string | null }): Promise<VisionResult> {
  const ctx = await context(input.missionId, input.category, input.habitId);
  const fallback: VisionResult = { kind: input.hintKind || "other", confidence: 0, extracted: {}, suggestions: [], flags: ["vision_unavailable"] };
  try {
    const system = await readFile(path.join(process.cwd(), "prompts", "lifesium", "agents", "vision.md"), "utf8");
    const local = new Intl.DateTimeFormat("en-GB", { timeZone: timezone(), dateStyle: "medium", timeStyle: "short" }).format(input.takenAt);
    const user = JSON.stringify({ server_time_utc: input.takenAt.toISOString(), local_time: local, user_selected_category: input.category || null, hint_kind: input.hintKind || null, phase: input.phase || "proof", open_habits: ctx.habits, active_missions: ctx.missions, instruction: "Return only the JSON object described in your instructions. The user-selected category is authoritative; assess evidence and suggest only compatible listed targets." });
    const out = await callLlm({ agentName: "lifesium-vision", systemPrompt: system, userMessages: [{ role: "user", content: user, images: [input.imageUrl] }], maxTokens: 700, temperature: 0.1, trigger: "capture" });
    const text = out.text || "";
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    const parsed = start >= 0 && end > start ? JSON.parse(text.slice(start, end + 1)) : null;
    if (!parsed) return { ...fallback, flags: ["unreadable_analysis"] };
    return sanitizeVision(parsed, ctx, input.hintKind);
  } catch (error: any) {
    return { ...fallback, error: String(error?.message || error).slice(0, 160) };
  }
}

/** A capture can validate something only when the server (not the client) scored it, it is fresh, unused and actually suggested this target. */
export async function usableCapture(captureId: unknown, target: { habitId?: string; missionId?: string }) {
  if (typeof captureId !== "string") return { ok: false as const, status: 400, error: "A capture is required." };
  const capture = await getPrisma().lifeCapture.findUnique({ where: { id: captureId } });
  if (!capture) return { ok: false as const, status: 404, error: "Capture not found." };
  if (Array.isArray(capture.usedFor) && capture.usedFor.length) return { ok: false as const, status: 409, error: "This capture was already used." };
  if (Number(capture.confidence) < MIN_CONFIDENCE) return { ok: false as const, status: 422, error: "Not clear enough to validate anything." };
  if (Date.now() - capture.takenAt.getTime() > CAPTURE_WINDOW_MS) return { ok: false as const, status: 422, error: "This capture is outside the 2-hour validation window." };
  const suggestions = ((capture.analysis as any)?.suggestions || []) as Suggestion[];
  const matches = suggestions.some((s) => (target.habitId && s.type === "habit" && s.id === target.habitId) || (target.missionId && s.type === "mission" && s.id === target.missionId));
  if (!matches) return { ok: false as const, status: 422, error: "The photo does not show this activity." };
  return { ok: true as const, capture };
}

const XP_DOMAIN: Record<string, string> = { gym: "gym", cardio: "gym", nutrition: "gym", sleep: "health", stress: "health", sun: "health", business: "business", discipline: "discipline", learning: "learning", other: "discipline" };
export const habitDomain = (category: string) => XP_DOMAIN[category] || "discipline";

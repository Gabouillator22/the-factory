import { getPrisma } from "../prisma";
import { callLlm } from "../llm/call";
import { startOfDay, today, timezone } from "./clock";
import { loadLifesiumPrompt } from "./prompts";

type ChatterLine = { speakerKey: string; toKey?: string | null; line: string; topic: string };

function dailySeed(value: string) {
  return [...value].reduce((seed, char) => (seed * 31 + char.charCodeAt(0)) >>> 0, 7);
}

function localDateTime(dayKey: string, hour: number, minute: number) {
  const probe = new Date(`${dayKey}T12:00:00Z`);
  const offset = new Intl.DateTimeFormat("en", { timeZone: timezone(), timeZoneName: "shortOffset" }).formatToParts(probe).find((part) => part.type === "timeZoneName")?.value || "GMT+7";
  const match = offset.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  const zone = match ? `${match[1]}${String(match[2]).padStart(2, "0")}:${match[3] || "00"}` : "+07:00";
  return new Date(`${dayKey}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00${zone}`);
}

function alfredDailyTime(dayKey: string, slot: number) {
  const seed = dailySeed(`alfred:${dayKey}:${slot}`);
  const hour = slot === 0 ? 9 + seed % 4 : 14 + seed % 6;
  return localDateTime(dayKey, hour, (seed >>> 8) % 60);
}

function alfredFallback(dayKey: string, slot: number) {
  const lines = [
    "Good morning, Gabriel. What is the one move that would make today count?",
    "A quick check-in: choose the next useful action, and I’ll keep the board clear around it.",
    "Your day is still yours to shape. What deserves your attention before anything else?",
    "One focused step will do. Which open mission should we move forward today?",
    "Checking in, Gabriel. Name the priority; the rest can wait its turn.",
  ];
  return lines[dailySeed(`${dayKey}:${slot}`) % lines.length];
}

async function makeAlfredRows(day: Date, dayKey: string, missingSlots: number[]) {
  let replies: string[] = [];
  try {
    const [prompt, activity] = await Promise.all([
      loadLifesiumPrompt("alfred"),
      getPrisma().lifeXpEvent.findMany({ where: { createdAt: { gte: day } }, select: { domain: true, xpDelta: true, reason: true }, take: 20 }),
    ]);
    const result = await callLlm({
      agentName: "lifesium-alfred", modelId: "openai_gpt4o_mini", trigger: `alfred-daily:${dayKey}`,
      systemPrompt: `${prompt}\n\nWrite two brief, natural in-app check-in messages to Gabriel, one for morning and one for afternoon. Use only the supplied activity facts. No invented appointments or personal facts. Keep each under 150 characters. Return strict JSON: {"messages":["...","..."]}.`,
      userMessages: [{ role: "user", content: JSON.stringify({ date: dayKey, timezone: timezone(), activity }) }], maxTokens: 260, temperature: 0.6,
    });
    const parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    if (Array.isArray(parsed?.messages)) replies = parsed.messages.filter((line: unknown) => typeof line === "string").map((line: string) => line.trim().slice(0, 150));
  } catch (error) {
    console.error("[lifesium-alfred] daily check-in generation failed", error);
  }
  return missingSlots.map((slot) => ({
    id: crypto.randomUUID(), day, threadKey: `alfred-daily:${dayKey}:${slot}`, speakerKey: "alfred", toKey: null,
    line: replies[slot] || alfredFallback(dayKey, slot), topic: "personal_check_in", trigger: `alfred-daily:${dayKey}`,
    scheduledAt: alfredDailyTime(dayKey, slot),
  }));
}

export async function ensureDailyChatter() {
  const prisma = getPrisma();
  const now = new Date();
  const day = startOfDay(now);
  const key = today(now);
  const alfredThreads = [0, 1].map((slot) => `alfred-daily:${key}:${slot}`);
  const existingAlfred = await prisma.lifeCastChatter.findMany({ where: { day, threadKey: { in: alfredThreads }, speakerKey: "alfred" }, select: { threadKey: true } });
  const missingAlfredSlots = [0, 1].filter((slot) => !existingAlfred.some((row) => row.threadKey === alfredThreads[slot]));
  if (await prisma.lifeCastChatter.count({ where: { day } })) {
    if (!missingAlfredSlots.length) return { created: 0, exists: true };
    const alfredRows = await makeAlfredRows(day, key, missingAlfredSlots);
    const inserted = await prisma.lifeCastChatter.createMany({ data: alfredRows, skipDuplicates: true });
    return { created: inserted.count, exists: false, alfred: inserted.count > 0 };
  }
  const cast = await prisma.lifeCast.findMany({ where: { active: true }, select: { key: true, name: true, title: true, voice: true }, take: 12 });
  if (cast.length < 2) return { created: 0, exists: false, reason: "Cast is not configured" };
  const facts = await prisma.lifeXpEvent.findMany({ where: { createdAt: { gte: day } }, select: { domain: true, xpDelta: true, reason: true }, take: 30 });
  let lines: ChatterLine[] = [];
  const prompt = await loadLifesiumPrompt("chatter", cast.slice(0, 4).map((person) => person.key));
  try {
    const result = await callLlm({
      agentName: "lifesium-chatter", modelId: "openai_gpt4o_mini", trigger: `lifesium-chatter:${key}`,
      systemPrompt: `${prompt}\n\nCreate two short conversations (three lines each) based only on the facts supplied. Use only these cast keys: ${cast.map((person) => person.key).join(", ")}. Output strict JSON matching {"lines":[{"speaker_key":"...","to_key":null,"line":"...","hour":9,"topic":"banter"}]}.`,
      userMessages: [{ role: "user", content: JSON.stringify({ date: key, timezone: timezone(), activity: facts, cast }) }], maxTokens: 650, temperature: 0.6,
    });
    const parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    const rows = Array.isArray(parsed) ? parsed : parsed?.lines;
    if (Array.isArray(rows)) lines = rows.filter((line: any) => cast.some((person) => person.key === (line.speaker_key || line.speakerKey)) && typeof line.line === "string").slice(0, 6).map((line: any) => ({ speakerKey: line.speaker_key || line.speakerKey, toKey: line.to_key ?? line.toKey ?? null, line: line.line, topic: line.topic || "banter" }));
  } catch (error) {
    console.error("[lifesium-chatter] generation failed", error);
  }
  if (!lines.length) {
    const fallback = await Promise.all(cast.slice(0, 6).map(async (person) => {
      const bible = await loadLifesiumPrompt("chatter", [person.key]);
      const matches = [...bible.matchAll(/^\s*\d+\.\s+(.+)$/gm)].map((match) => match[1]).slice(0, 10);
      return matches.length ? matches[Math.floor(Math.random() * matches.length)] : "The board is quiet. Pick one useful move and log it.";
    }));
    lines = fallback.map((line, index) => ({ speakerKey: cast[index % cast.length].key, line: line.slice(0, 160), topic: "banter" }));
  }
  const scheduleHours = [9, 11, 13, 16, 19];
  const uniqueLines = lines.filter((line, index) => lines.findIndex((other) => other.speakerKey === line.speakerKey) === index).slice(0, scheduleHours.length);
  const data = uniqueLines.map((line, index) => ({
    id: crypto.randomUUID(), day, threadKey: `daily:${key}:${index < 3 ? 1 : 2}`, speakerKey: line.speakerKey,
    toKey: line.toKey || null, line: line.line.slice(0, 160), topic: line.topic || "banter",
    trigger: `daily:${key}`, scheduledAt: localDateTime(key, scheduleHours[index], (dailySeed(`${key}:${index}`) >>> 5) % 60),
  }));
  data.push(...await makeAlfredRows(day, key, [0, 1]));
  const inserted = await prisma.lifeCastChatter.createMany({ data, skipDuplicates: true });
  return { created: inserted.count, exists: false, alfred: true };
}

export async function publishDueChatter() {
  const prisma = getPrisma();
  const due = await prisma.lifeCastChatter.findMany({ where: { seenAt: null, scheduledAt: { lte: new Date() } }, orderBy: { scheduledAt: "asc" }, take: 30 });
  let published = 0;
  for (const line of due) {
    const claimed = await prisma.lifeCastChatter.updateMany({ where: { id: line.id, seenAt: null }, data: { seenAt: new Date() } });
    if (!claimed.count) continue;
    const speaker = await prisma.lifeCast.findUnique({ where: { key: line.speakerKey }, select: { name: true, portraitUrl: true } });
    await prisma.notification.create({ data: { id: crypto.randomUUID(), kind: "cast_message", payload: { chatterId: line.id, speakerKey: line.speakerKey, title: speaker?.name || line.speakerKey, message: line.line, portrait_url: speaker?.portraitUrl, topic: line.topic } } });
    published += 1;
  }
  return published;
}

import { getPrisma } from "../prisma";
import { callLlm } from "../llm/call";
import { startOfDay, today, timezone } from "./clock";
import { loadLifesiumPrompt } from "./prompts";

type ChatterLine = { speakerKey: string; toKey?: string | null; line: string; topic: string };

export async function ensureDailyChatter() {
  const prisma = getPrisma();
  const now = new Date();
  const day = startOfDay(now);
  const key = today(now);
  if (await prisma.lifeCastChatter.count({ where: { day } })) return { created: 0, exists: true };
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
  const scheduleHours = [9, 11, 13, 16, 19, 21];
  const uniqueLines = lines.filter((line, index) => lines.findIndex((other) => other.speakerKey === line.speakerKey) === index).slice(0, 6);
  const data = uniqueLines.map((line, index) => ({
    id: crypto.randomUUID(), day, threadKey: `daily:${key}:${index < 3 ? 1 : 2}`, speakerKey: line.speakerKey,
    toKey: line.toKey || null, line: line.line.slice(0, 160), topic: line.topic || "banter",
    trigger: `daily:${key}`, scheduledAt: new Date(`${key}T${String(scheduleHours[index]).padStart(2, "0")}:00:00+07:00`),
  }));
  const inserted = await prisma.lifeCastChatter.createMany({ data, skipDuplicates: true });
  return { created: inserted.count, exists: false };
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

import { getPrisma } from "../prisma";
import { expireMissions, proposeMission } from "./missions";
import { publishDueChatter } from "./chatter";
import { timezone, today } from "./clock";

function slotKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "00";
  const minute = Number(part("minute")) < 30 ? "00" : "30";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${minute}`;
}

export async function runLifesiumPulse(now = new Date()) {
  const prisma = getPrisma();
  const slot = slotKey(now);
  try { await prisma.lifePulseRun.create({ data: { slot } }); }
  catch (error: any) { if (error?.code === "P2002") return { skipped: true, slot }; throw error; }
  const published = await publishDueChatter();
  const expired = await expireMissions();
  const spawnSlotsCreated = await ensureSpawnSlots(now);
  const spawnMissions = await consumeDueSpawnSlots(now);
  const dueAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const task = await prisma.bizTask.findFirst({ where: { dueDate: { gte: now, lte: dueAt }, status: "a_faire", NOT: { description: { startsWith: "[Lifesium pulse]" } } }, orderBy: [{ priority: "desc" }, { dueDate: "asc" }] });
  let missionId: string | null = null;
  if (task) {
    const existing = await prisma.lifeMission.findFirst({ where: { entityLink: `pulse-task:${task.id}`, status: { in: ["proposed", "active", "completed"] } }, select: { id: true } });
    if (!existing) {
      const mission = await proposeMission({ giverKey: "operator", domain: "business", type: "deadline", entityLink: `pulse-task:${task.id}`, title: "Deadline incoming", brief: `Business task due soon: ${task.title}. Take the next concrete step and keep proof.`, proof: "data", xp: 35, points: 18, expiresAt: task.dueDate || dueAt });
      missionId = mission.id;
    }
  }
  return { skipped: false, slot, publishedChatter: published, expiredMissions: expired, spawnSlotsCreated, spawnMissions, missionId };
}

// Draw the day's drops once and store them, so repeated pulses cannot reroll the schedule.
export async function ensureSpawnSlots(now = new Date()) {
  const prisma = getPrisma();
  const dayKey = today(now);
  const day = new Date(`${dayKey}T00:00:00.000Z`);
  if (await prisma.lifeSpawnSlot.count({ where: { day, kind: "random_drop" } })) return 0;
  const slots = calculateSpawnTimes(dayKey).map((minute, index) => {
    const hours = String(Math.floor(minute / 60)).padStart(2, "0");
    const mins = String(minute % 60).padStart(2, "0");
    return { id: `spawn-${dayKey}-${index + 1}`, day, kind: "random_drop", source: "director", plannedAt: new Date(`${dayKey}T${hours}:${mins}:00+07:00`) };
  });
  if (!slots.length) return 0;
  return (await prisma.lifeSpawnSlot.createMany({ data: slots, skipDuplicates: true })).count;
}

export function calculateSpawnTimes(dayKey: string) {
  const candidates: number[] = [];
  for (let minute = 390; minute <= 1200; minute += 30) candidates.push(minute);
  let seed = [...dayKey].reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7);
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const wanted = 2 + Math.floor(rand() * 3);
  const chosen: number[] = [];
  while (chosen.length < wanted && candidates.length) {
    const index = Math.floor(rand() * candidates.length);
    const minute = candidates.splice(index, 1)[0];
    if (chosen.every((other) => Math.abs(other - minute) >= 90)) chosen.push(minute);
  }
  return chosen.sort((a, b) => a - b);
}

export async function consumeDueSpawnSlots(now = new Date()) {
  const prisma = getPrisma();
  const day = new Date(`${today(now)}T00:00:00.000Z`);
  const consumedToday = await prisma.lifeMission.count({ where: { source: "pulse_spawn", createdAt: { gte: day } } });
  let remaining = Math.max(0, 6 - consumedToday);
  const due = await prisma.lifeSpawnSlot.findMany({ where: { day, kind: "random_drop", consumedAt: null, plannedAt: { lte: now } }, orderBy: { plannedAt: "asc" }, take: remaining });
  let spawned = 0;
  for (const slot of due) {
    const claimed = await prisma.lifeSpawnSlot.updateMany({ where: { id: slot.id, consumedAt: null }, data: { consumedAt: now } });
    if (!claimed.count) continue;
    const localHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone(), hour: "2-digit", hourCycle: "h23" }).format(slot.plannedAt));
    if (localHour >= 8 && localHour < 12) {
      await proposeMission({ giverKey: "operator", type: "random", domain: "business", source: "pulse_spawn", entityLink: `spawn:${slot.id}`, title: "The Operator · Focus Window", brief: "A protected desk drop: move one revenue or delivery task forward, then log the concrete output.", proof: "linked_task_and_note", xp: 40, points: 20 });
      spawned++;
      continue;
    }
    const templates = await prisma.lifeChallengeTemplate.findMany({ where: { active: true }, select: { id: true, titleSeed: true, description: true, castKey: true, domain: true, proof: true, xp: true, points: true, conditions: true }, take: 100 });
    const eligible = templates.filter((item) => {
      const conditions = item.conditions && typeof item.conditions === "object" ? item.conditions as Record<string, unknown> : {};
      return conditions.desk_ok !== true && (typeof conditions.map_type !== "string" || conditions.map_type !== "office");
    });
    const template = eligible.length ? eligible[Math.floor(Math.random() * eligible.length)] : null;
    if (template) {
      await proposeMission({ giverKey: template.castKey, type: "random", domain: template.domain, source: "pulse_spawn", challengeTemplateId: template.id, entityLink: `spawn:${slot.id}`, title: template.titleSeed, brief: template.description, proof: template.proof, xp: template.xp, points: template.points });
    } else {
      await proposeMission({ giverKey: "operator", type: "random", domain: "business", source: "pulse_spawn", entityLink: `spawn:${slot.id}`, title: "A Useful Move", brief: "Choose one concrete task that advances revenue, health, or delivery. Keep a small proof of completion.", proof: "note", xp: 25, points: 12 });
    }
    spawned++;
  }
  return spawned;
}

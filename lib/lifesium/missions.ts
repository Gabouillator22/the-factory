import { getPrisma } from "../prisma";
import { awardXp } from "./xp-engine";
import { startOfDay } from "./clock";

export async function proposeMission(input: { giverKey: string; type: string; domain: string; entityLink?: string; challengeTemplateId?: string; proof: string; xp: number; points: number; expiresAt?: Date; title?: string; brief?: string; imageUrl?: string; location?: { lat: number; lng: number; label?: string } }) {
  const prisma = getPrisma();
  const cast = await prisma.lifeCast.findUnique({ where: { key: input.giverKey } });
  if (!cast) throw new Error("Unknown cast member");
  let location = input.location;
  if (!location && ["talk_stranger", "approach", "sun_20", "no_phone_walk", "run_5k"].includes(input.type)) {
    const setting = await prisma.setting.findUnique({ where: { key: "saved_places" } });
    const places = Array.isArray(setting?.value) ? setting.value : [];
    const match = places.find((p) => p && typeof p === "object" && "lat" in p && "lng" in p) as { lat?: number; lng?: number; label?: string } | undefined;
    if (match && Number.isFinite(Number(match.lat)) && Number.isFinite(Number(match.lng))) location = { lat: Number(match.lat), lng: Number(match.lng), label: String(match.label || "Saved place") };
  }
  const mission = await prisma.lifeMission.create({ data: { id: crypto.randomUUID(), title: input.title || "The Next Move", brief: input.brief || `${cast.name} has a clear assignment. Complete the action and keep the proof.`, giverKey: input.giverKey, type: input.type, domain: input.domain, source: "manual", challengeTemplateId: input.challengeTemplateId, entityLink: input.entityLink, proof: input.proof, xpReward: input.xp, pointsReward: input.points, expiresAt: input.expiresAt, location, imageUrl: input.imageUrl } });
  await prisma.notification.createMany({ data: [{ id: crypto.randomUUID(), kind: "mission_proposed", payload: { missionId: mission.id, giverKey: input.giverKey } }, { id: crypto.randomUUID(), kind: "cast_call", payload: { missionId: mission.id, giverKey: input.giverKey } }] });
  return mission;
}

export async function ensureDailyMissions() {
  const prisma = getPrisma();
  const dayStart = startOfDay();
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const calls = [
    { key: "morning", giverKey: "jocko", domain: "discipline", title: "Day One · Morning Protocol", brief: "Make the bed, log your morning check-in, get outside before 10:00, and open the first task for the day. Log the matching habits as you go.", proof: "habit_logs", xp: 45, points: 22, imageUrl: "/lifesium/missions/phuket-day-night.jpg" },
    { key: "deep-work", giverKey: "operator", domain: "business", title: "The Operator · Focus Block", brief: "Choose one high-value Factory task and give it a protected 60-minute block. Finish with a saved deliverable or a concrete next step.", proof: "linked_task_and_note", xp: 50, points: 25, imageUrl: "/lifesium/missions/focused-work.jpg" },
    { key: "movement", giverKey: "trainer", domain: "gym", title: "Move the Needle · Training", brief: "Complete a strength session or 25 minutes of easy cardio. Scale the effort to recovery; log the session as proof.", proof: "workout_log", xp: 35, points: 18, imageUrl: "/lifesium/missions/gym-curl.jpg" },
    { key: "fuel", giverKey: "lav", domain: "health", title: "Fuel the Build · Real Meal", brief: "Eat one proper meal with a clear protein source and capture it. Keep the choice practical for today's schedule.", proof: "meal_capture", xp: 15, points: 8, imageUrl: "/lifesium/missions/meal-prep.jpg" },
  ];
  for (const call of calls) {
    const id = `daily-${dayKey}-${call.key}`;
    const mission = await prisma.lifeMission.upsert({ where: { id }, create: { id, title: call.title, brief: call.brief, giverKey: call.giverKey, type: "daily", domain: call.domain, source: "director", proof: call.proof, xpReward: call.xp, pointsReward: call.points, imageUrl: call.imageUrl, expiresAt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000) }, update: {} });
    await prisma.notification.createMany({ data: [{ id: `notify-${id}`, kind: "mission_proposed", payload: { missionId: mission.id, giverKey: call.giverKey } }], skipDuplicates: true });
  }
}

export async function completeMissionsLinkedTo(entityLink: string, verified = true) {
  const prisma = getPrisma();
  const missions = await prisma.lifeMission.findMany({ where: { entityLink, status: { in: ["proposed", "active"] } } });
  for (const mission of missions) {
    await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "completed", verified, completedAt: new Date() } });
    await awardXp({ sourceType: "mission", sourceId: mission.id, domain: mission.domain, xpDelta: verified ? mission.xpReward : Math.floor(mission.xpReward / 2), pointsDelta: verified ? mission.pointsReward : Math.floor(mission.pointsReward / 2), verified, reason: `Mission completed: ${mission.title}` });
    await prisma.lifeCast.update({ where: { key: mission.giverKey }, data: { affinity: { increment: verified ? 1 : 0 } } });
  }
  return missions.length;
}

export async function expireMissions() {
  const prisma = getPrisma();
  const expired = await prisma.lifeMission.findMany({ where: { status: "active", expiresAt: { lt: new Date() } } });
  for (const mission of expired) {
    await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "expired" } });
    await prisma.lifeRivalEvent.create({ data: { id: crypto.randomUUID(), rivalKey: "oldself", reasonKey: `mission_expired:${mission.id}`, points: 1 } }).catch(() => null);
    await prisma.lifeRivalScore.upsert({ where: { rivalKey: "oldself" }, create: { rivalKey: "oldself", points: 1 }, update: { points: { increment: 1 } } });
  }
  return expired.length;
}

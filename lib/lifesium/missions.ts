import { getPrisma } from "../prisma";
import { awardXp } from "./xp-engine";
import { startOfDay } from "./clock";

export async function proposeMission(input: { giverKey: string; type: string; domain: string; entityLink?: string; challengeTemplateId?: string; proof: string; xp: number; points: number; expiresAt?: Date; title?: string; brief?: string; location?: { lat: number; lng: number; label?: string } }) {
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
  const mission = await prisma.lifeMission.create({ data: { id: crypto.randomUUID(), title: input.title || "The Next Move", brief: input.brief || `${cast.name} has a clear assignment. Complete the action and keep the proof.`, giverKey: input.giverKey, type: input.type, domain: input.domain, source: "manual", challengeTemplateId: input.challengeTemplateId, entityLink: input.entityLink, proof: input.proof, xpReward: input.xp, pointsReward: input.points, expiresAt: input.expiresAt, location } });
  await prisma.notification.createMany({ data: [{ id: crypto.randomUUID(), kind: "mission_proposed", payload: { missionId: mission.id, giverKey: input.giverKey } }, { id: crypto.randomUUID(), kind: "cast_call", payload: { missionId: mission.id, giverKey: input.giverKey } }] });
  return mission;
}

export async function ensureDailyMissions() {
  const prisma = getPrisma();
  const existing = await prisma.lifeMission.count({ where: { source: "director", createdAt: { gte: startOfDay() } } });
  if (existing) return;
  const calls = [
    { giverKey: "operator", domain: "business", title: "Cold Call", brief: "Open the acquisition board. Complete one concrete outreach block and keep the proof.", proof: "photo_and_data", xp: 50, points: 25 },
    { giverKey: "goggins", domain: "discipline", title: "No Excuses", brief: "Choose the hard thing you have been avoiding. Finish it today and show the evidence.", proof: "photo", xp: 30, points: 15 },
    { giverKey: "healer", domain: "health", title: "Clean Slate", brief: "Protect one recovery action before the day closes. A clear note or capture is the proof.", proof: "photo_and_note", xp: 25, points: 12 },
  ];
  for (const call of calls) {
    const mission = await prisma.lifeMission.create({ data: { id: crypto.randomUUID(), title: call.title, brief: call.brief, giverKey: call.giverKey, type: "daily", domain: call.domain, source: "director", proof: call.proof, xpReward: call.xp, pointsReward: call.points, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
    await prisma.notification.create({ data: { id: crypto.randomUUID(), kind: "mission_proposed", payload: { missionId: mission.id, giverKey: call.giverKey } } });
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

import { getPrisma } from "../prisma";
import { awardXp } from "./xp-engine";
import { startOfDay } from "./clock";

export const MISSION_TYPES = ["main", "side", "daily", "challenge", "story", "random", "bounty", "deadline", "weekly"] as const;
const PLACE_TYPES = new Set(["gym", "muay_thai", "pool", "coworking", "coffee", "beach", "restaurant", "market", "viewpoint", "office", "client"]);
const ART_BY_PLACE: Record<string, string> = {
  gym: "/lifesium/missions/gym-curl.jpg", muay_thai: "/lifesium/missions/gym-interior.jpg", pool: "/lifesium/missions/phuket-pool-hall.jpg",
  coworking: "/lifesium/missions/focused-work.jpg", coffee: "/lifesium/missions/wecafe.jpg", beach: "/lifesium/missions/nai-harn-bay.jpg",
  restaurant: "/lifesium/missions/pad-thai.jpg", market: "/lifesium/missions/grocery.jpg", viewpoint: "/lifesium/missions/phuket-bike-route.jpg",
  office: "/lifesium/missions/focused-work.jpg", client: "/lifesium/missions/coffee-conversation.jpg", home: "/lifesium/missions/meal-prep.jpg",
};
const ART_BY_DOMAIN: Record<string, string> = {
  gym: ART_BY_PLACE.gym, fitness: ART_BY_PLACE.gym, cardio: ART_BY_PLACE.viewpoint,
  business: ART_BY_PLACE.coworking, work: ART_BY_PLACE.coworking, creator: ART_BY_PLACE.coworking,
  recovery: ART_BY_PLACE.home, food: ART_BY_PLACE.restaurant, nutrition: ART_BY_PLACE.market,
  social: ART_BY_PLACE.coffee, mastery: ART_BY_PLACE.pool, travel: ART_BY_PLACE.beach,
};
export function missionArtFor(domain?: string | null, mapType?: string | null) {
  return (mapType && ART_BY_PLACE[mapType]) || (domain && ART_BY_DOMAIN[domain.toLowerCase()]) || "/lifesium/missions/phuket-day-night.jpg";
}

const firstSentence = (text?: string | null) => String(text || "").split(/(?<=[.!?])\s/)[0].slice(0, 140);
export async function proposeMission(input: { giverKey: string; type: typeof MISSION_TYPES[number]; domain: string; entityLink?: string; challengeTemplateId?: string; proof: string; xp: number; points: number; expiresAt?: Date; title?: string; brief?: string; imageUrl?: string; source?: string; location?: { lat: number; lng: number; label?: string } }) {
  const prisma = getPrisma();
  if (!MISSION_TYPES.includes(input.type)) throw new Error("Unsupported mission type");
  const cast = await prisma.lifeCast.findUnique({ where: { key: input.giverKey } });
  if (!cast) throw new Error("Unknown cast member");
  let location = input.location;
  let placeId: string | undefined;
  let mapType: string | undefined;
  let regionKey: string | undefined;
  const template = input.challengeTemplateId ? await prisma.lifeChallengeTemplate.findUnique({ where: { id: input.challengeTemplateId }, select: { conditions: true } }) : null;
  const conditions = template?.conditions && typeof template.conditions === "object" ? template.conditions as Record<string, unknown> : {};
  const requestedPlaceType = typeof conditions.map_type === "string" && PLACE_TYPES.has(conditions.map_type) ? conditions.map_type : undefined;
  const imageUrl = input.imageUrl || (typeof conditions.image_url === "string" ? conditions.image_url : undefined) || missionArtFor(input.domain, requestedPlaceType);
  mapType = requestedPlaceType;
  if (!location && requestedPlaceType) {
    const homeSetting = await prisma.setting.findUnique({ where: { key: "home_location" }, select: { value: true } });
    const home = homeSetting?.value && typeof homeSetting.value === "object" ? homeSetting.value as Record<string, unknown> : {};
    const originLat = Number(home.lat ?? 7.845), originLng = Number(home.lng ?? 98.337);
    const candidates = await prisma.lifePlace.findMany({ where: { mapType: requestedPlaceType }, select: { id: true, name: true, lat: true, lng: true, regionKey: true, visitedCount: true } });
    const eligible = conditions.requires_new_place === true ? candidates.filter((item) => item.visitedCount === 0) : candidates;
    const nearest = eligible.sort((a, b) => Math.hypot(a.lat-originLat, a.lng-originLng) - Math.hypot(b.lat-originLat, b.lng-originLng))[0];
    if (nearest) { location = { lat: nearest.lat, lng: nearest.lng, label: nearest.name }; placeId = nearest.id; regionKey = nearest.regionKey || undefined; }
  }
  if (!location) {
    const homeSetting = await prisma.setting.findUnique({ where: { key: "home_location" }, select: { value: true } });
    const home = homeSetting?.value && typeof homeSetting.value === "object" ? homeSetting.value as Record<string, unknown> : {};
    const lat = Number(home.lat ?? 7.845), lng = Number(home.lng ?? 98.337);
    location = { lat: Number.isFinite(lat) ? lat : 7.845, lng: Number.isFinite(lng) ? lng : 98.337, label: requestedPlaceType ? "Choose a place" : String(home.label || "Residence") };
  }
  const mission = await prisma.lifeMission.create({ data: { id: crypto.randomUUID(), title: input.title || "The Next Move", brief: input.brief || `${cast.name} has a clear assignment. Complete the action and keep the proof.`, giverKey: input.giverKey, type: input.type, domain: input.domain, source: input.source || "manual", challengeTemplateId: input.challengeTemplateId, entityLink: input.entityLink, proof: input.proof, xpReward: input.xp, pointsReward: input.points, expiresAt: input.expiresAt, location, imageUrl, placeId, mapType, regionKey } });
  await prisma.notification.createMany({ data: [{ id: crypto.randomUUID(), kind: "mission_proposed", payload: { missionId: mission.id, giverKey: input.giverKey, title: `${input.giverKey} · ${mission.title}`, message: firstSentence(mission.brief) } }, { id: crypto.randomUUID(), kind: "cast_call", payload: { missionId: mission.id, giverKey: input.giverKey, title: `${input.giverKey} · ${mission.title}`, message: firstSentence(mission.brief) } }] });
  return mission;
}

export async function ensureDailyMissions() {
  const prisma = getPrisma();
  const dayStart = startOfDay();
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const calls = [
    { key: "morning", giverKey: "jocko", domain: "discipline", title: "Day One · Morning Protocol", brief: "Make the bed, log your morning check-in, get outside before 10:00, and open the first task for the day. Log the matching habits as you go.", proof: "habit_logs", xp: 45, points: 22, imageUrl: "/lifesium/missions/phuket-day-night.jpg" },
    { key: "deep-work", challengeKey: "progress_deep_work_block", giverKey: "operator", domain: "business", title: "The Operator · Focus Block", brief: "Choose one high-value Factory task and give it a protected 60-minute block. Finish with a saved deliverable or a concrete next step.", proof: "linked_task_and_note", xp: 50, points: 25, imageUrl: "/lifesium/missions/focused-work.jpg" },
    { key: "movement", giverKey: "trainer", domain: "gym", title: "Move the Needle · Training", brief: "Complete a strength session or 25 minutes of easy cardio. Scale the effort to recovery; log the session as proof.", proof: "workout_log", xp: 35, points: 18, imageUrl: "/lifesium/missions/gym-curl.jpg" },
    { key: "fuel", giverKey: "lav", domain: "health", title: "Fuel the Build · Real Meal", brief: "Eat one proper meal with a clear protein source and capture it. Keep the choice practical for today's schedule.", proof: "meal_capture", xp: 15, points: 8, imageUrl: "/lifesium/missions/meal-prep.jpg" },
  ];
  for (const call of calls) {
    const id = `daily-${dayKey}-${call.key}`;
    const challenge = "challengeKey" in call ? await prisma.lifeChallengeTemplate.findUnique({ where: { key: call.challengeKey }, select: { id: true } }) : null;
    const mission = await prisma.lifeMission.upsert({ where: { id }, create: { id, title: call.title, brief: call.brief, giverKey: call.giverKey, type: "daily", domain: call.domain, source: "director", proof: call.proof, xpReward: call.xp, pointsReward: call.points, imageUrl: call.imageUrl, challengeTemplateId: challenge?.id, expiresAt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000) }, update: { challengeTemplateId: challenge?.id } });
    await prisma.notification.createMany({ data: [{ id: `notify-${id}`, kind: "mission_proposed", payload: { missionId: mission.id, giverKey: call.giverKey, title: `${call.giverKey} · ${call.title}`, message: firstSentence(call.brief) } }], skipDuplicates: true });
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

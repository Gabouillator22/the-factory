import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";
import { today as dayKey, timezone } from "../../../lib/lifesium/clock";
import { xpToNext } from "../../../lib/lifesium/ranks";
import { dailyBundle } from "../../../lib/lifesium/day-service";
import { GET as conditionsGET } from "../lifesium/conditions/route";

export const dynamic = "force-dynamic";

// The TV wall is a read-only view of LYFE. It reuses LYFE's own engines (daily bundle, conditions, campaigns)
// so the numbers on the wall are the numbers in the app. Each block fails on its own: null = "no data" on screen.
const safe = async (fn: () => Promise<any>): Promise<any> => {
  try {
    return await fn();
  } catch (error) {
    console.error("[tv] block failed", error instanceof Error ? error.message : error);
    return null;
  }
};
const DAY = 86_400_000;
const addDays = (key: string, n: number) =>
  new Date(new Date(`${key}T00:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10);
const keyOf = (date: Date | string) => dayKey(new Date(date));
let payloadCache: { until: number; value: any } | null = null;

export async function GET() {
  if (payloadCache && payloadCache.until > Date.now())
    return NextResponse.json(payloadCache.value, { headers: { "Cache-Control": "no-store" } });
  const prisma = getPrisma() as any;
  const today = dayKey();
  const tz = timezone();
  const startOfToday = new Date(`${today}T00:00:00+07:00`);

  const [bundle, character, conditions, campaigns, news, clients, dms, tasks, places, activeMissions, xpLog] =
    await Promise.all([
      safe(() => dailyBundle(today)),
      safe(() => prisma.lifeCharacter.findUnique({ where: { id: "main" } })),
      safe(async () => (await conditionsGET()).json()),
      safe(() => prisma.$queryRaw`SELECT key, name, type, goal, deadline, created_at FROM life_campaigns`),
      safe(() =>
        prisma.lifeNewsItem.findMany({
          where: { state: { not: "dismissed" }, headline: { not: null } },
          orderBy: [{ publishedAt: "desc" }],
          take: 3,
          select: { id: true, headline: true, title: true },
        }),
      ),
      safe(() => prisma.bizClient.findMany({ select: { status: true, mrrCents: true } })),
      safe(() =>
        prisma.dmMessage.findMany({
          where: { createdAt: { gte: new Date(startOfToday.getTime() - 6 * DAY) } },
          select: { direction: true, createdAt: true },
        }),
      ),
      safe(() =>
        prisma.bizTask.findMany({
          where: { status: { notIn: ["fait", "annule"] } },
          select: { dueDate: true },
        }),
      ),
      safe(() =>
        prisma.lifePlace.findMany({
          where: { lat: { not: null }, lng: { not: null } },
          select: { id: true, name: true, lat: true, lng: true, pinType: true, favorite: true },
          take: 200,
        }),
      ),
      safe(() =>
        prisma.lifeMission.findMany({
          where: { status: { in: ["proposed", "active"] } },
          select: {
            id: true,
            title: true,
            status: true,
            pointsReward: true,
            place: { select: { lat: true, lng: true } },
          },
          take: 50,
        }),
      ),
      safe(() =>
        prisma.lifeXpEvent.findMany({
          where: { createdAt: { gte: new Date(Date.now() - DAY) } },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true, reason: true, xpDelta: true },
          take: 30,
        }),
      ),
    ]);

  const day = bundle
    ? {
        pct: bundle.pct,
        counts: bundle.counts,
        parts: bundle.parts,
        countsDetail: bundle.countsDetail,
        streak: bundle.streak,
        program: bundle.program,
        weekAverage: bundle.weekAverage,
        rank: bundle.rankTitle,
        five: bundle.five,
        morning: bundle.morning,
        left: bundle.left,
        history: bundle.dailyHistory.map((r: any) => ({ day: r.day, pct: r.pct })),
        week: bundle.week,
        xp30: bundle.xp30,
        missions: bundle.missions
          .slice(0, 4)
          .map((m: any) => ({ id: m.id, title: m.title, status: m.status, points: m.points })),
      }
    : null;

  // Calendar: LYFE already merges the Business OS events with Google Calendar when it is connected.
  const nowMs = Date.now();
  const tomorrow = addDays(today, 1);
  const events = bundle
    ? bundle.calendar
        .map((e: any) => ({
          id: e.id,
          title: e.title,
          start: e.start,
          end: e.end || null,
          source: e.source,
          allDay: !String(e.start).includes("T"),
          date: String(e.start).includes("T") ? keyOf(e.start) : String(e.start),
        }))
        .filter(
          (e: any) =>
            (e.date === today && (e.allDay || new Date(e.start).getTime() > nowMs - 3_600_000)) ||
            e.date === tomorrow,
        )
        .slice(0, 8)
    : null;

  const campaignRows = Array.isArray(campaigns)
    ? ["empire", "icon", "olympian", "mercenary", "iron_discipline"]
        .map((k) => campaigns.find((c: any) => c.key === k))
        .filter(Boolean)
        .map((c: any) => {
          const start = c.created_at || c.start || null;
          const deadline = c.deadline || null;
          const daysLeft = deadline
            ? Math.round((new Date(deadline).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / DAY)
            : null;
          const timeBurned =
            start && deadline
              ? Math.max(
                  0,
                  Math.min(
                    1,
                    (Date.now() - new Date(start).getTime()) /
                      Math.max(1, new Date(deadline).getTime() - new Date(start).getTime()),
                  ),
                )
              : null;
          return {
            key: c.key,
            name: c.name,
            goal: c.goal,
            start,
            deadline,
            daysLeft,
            timeBurned,
            progress: null,
          };
        })
    : null;

  const out = (dms ?? []).filter((m: any) => ["outbound", "outgoing"].includes(m.direction));
  const active = (clients ?? []).filter((c: any) => c.status === "actif");
  const work =
    clients || dms || tasks
      ? {
          clientsActive: active.length,
          mrr: active.reduce((n: number, c: any) => n + c.mrrCents, 0) / 100,
          dmsToday: out.filter((m: any) => keyOf(m.createdAt) === today).length,
          dms7: out.length,
          tasksOpen: (tasks ?? []).length,
          tasksLate: (tasks ?? []).filter((t: any) => t.dueDate && keyOf(t.dueDate) < today).length,
          dmSpark: Array.from({ length: 7 }, (_, index) => {
            const day = addDays(today, index - 6);
            return { day, sent: out.filter((m: any) => keyOf(m.createdAt) === day).length };
          }),
        }
      : null;
  const log = [
    ...(xpLog || []).map((event: any) => ({
      at: event.createdAt.toISOString(),
      type: "xp" as const,
      text: event.reason || "XP earned",
      xp: event.xpDelta,
    })),
    ...(news || []).map((item: any) => ({
      at: new Date().toISOString(),
      type: "news" as const,
      text: item.headline || item.title,
      xp: null,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 30);
  const value = {
    at: new Date().toISOString(),
    tz,
    today,
    character: character
      ? {
          codename: character.codename,
          level: character.level,
          xp: character.xp,
          xpToNext: xpToNext(character.level),
          points: character.totalPoints,
        }
      : null,
    day,
    events,
    conditions: conditions && !conditions.error ? conditions : null,
    campaigns: campaignRows,
    places:
      places?.map((place: any) => ({
        id: place.id,
        name: place.name,
        lat: place.lat,
        lng: place.lng,
        type: place.pinType || null,
        favorite: place.favorite,
      })) || null,
    missions:
      activeMissions?.map((mission: any) => ({
        id: mission.id,
        title: mission.title,
        status: mission.status,
        points: mission.pointsReward,
        lat: mission.place?.lat || null,
        lng: mission.place?.lng || null,
      })) || null,
    work,
    log,
  };
  payloadCache = { until: Date.now() + 10_000, value };
  return NextResponse.json(value, { headers: { "Cache-Control": "no-store" } });
}

import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { optimizedAssetUrl } from "../../../../lib/lifesium/images";
import atlas from "../../../../migration/data/lifesium-atlas-places.json";

export const dynamic = "force-dynamic";

type Latlng = { lat: number; lng: number; label?: string };
type AtlasEntry = { missions?: { title: string; rarity: string; pts: number }[]; encounter?: { key: string; name: string; parts: [string, string][]; unlock: string } | null };
const ATLAS = atlas as unknown as Record<string, AtlasEntry>;
const RARITY_PTS: Record<string, number> = { C: 30, R: 75, E: 150, L: 400 };
// Mission map type -> the place categories that can host it.
const HOSTS: Record<string, string[]> = { beach: ["beach"], viewpoint: ["viewpoint"], market: ["market"], restaurant: ["market"], coffee: ["coffee"], gym: ["gym"], muay_thai: ["gym"] };
const HOME_TYPES = new Set(["home", "office", "client", "pool", "coworking"]);

function point(value: unknown): Latlng | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  const lat = Number(p.lat), lng = Number(p.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, label: String(p.label || "") } : null;
}
function hash(text: string) { let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return Math.abs(h); }

export async function GET() {
  const prisma = getPrisma();
  const [home, savedPlaces, missions, captures] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "home_location" } }),
    prisma.lifePlace.findMany(),
    prisma.lifeMission.findMany({ where: { status: { in: ["proposed", "active"] } }, select: { id: true, title: true, brief: true, giverKey: true, type: true, mapType: true, placeId: true, xpReward: true, pointsReward: true, status: true, expiresAt: true, location: true, imageUrl: true } }),
    prisma.lifeCapture.findMany({ where: { takenAt: { gte: new Date(Date.now() - 7 * 86400000) }, lat: { not: null }, lng: { not: null } }, select: { id: true, kind: true, lat: true, lng: true } }),
  ]);
  const safehouses = savedPlaces.filter((p) => p.mapType === "safehouse" || p.mapType === "home");
  const center = point(home?.value) || (safehouses[0] ? { lat: safehouses[0].lat, lng: safehouses[0].lng, label: safehouses[0].name } : { lat: 7.8804, lng: 98.3923, label: "Phuket" });

  const places = savedPlaces.map((p) => {
    const atlasKey = p.id.startsWith("atlas_") ? p.id.slice(6) : "";
    const extra = ATLAS[atlasKey] || {};
    const safehouse = p.mapType === "safehouse" || p.mapType === "home";
    const pin = safehouse ? "safehouse" : p.pinType || "collectible";
    return {
      id: p.id, kind: pin, pin, category: p.mapType, title: p.name, lat: p.lat, lng: p.lng, placeId: p.id,
      rarity: p.rarity || null, pts: p.rarity ? RARITY_PTS[p.rarity] : null, zone: p.zoneKey, collection: p.collectionKey,
      visitedCount: p.visitedCount, missions: extra.missions || [], encounter: extra.encounter || null, href: null,
    };
  });

  const hostsFor = (mapType: string | null) => places.filter((p) => p.pin !== "safehouse" && (HOSTS[mapType || ""] || []).includes(p.category));
  let unplaced = 0;
  const missionPins = missions.flatMap((m) => {
    const type = m.mapType || "";
    const own = point(m.location);
    const placed = m.placeId ? places.find((p) => p.placeId === m.placeId) : null;
    let spot: Latlng | null = own || (placed ? { lat: placed.lat, lng: placed.lng } : null);
    let auto = false;
    if (!spot && HOME_TYPES.has(type) && safehouses[0]) spot = { lat: safehouses[0].lat, lng: safehouses[0].lng };
    if (!spot) {
      const hosts = hostsFor(m.mapType);
      if (hosts.length) { const host = hosts[hash(m.id) % hosts.length]; spot = { lat: host.lat, lng: host.lng }; auto = true; }
    }
    if (!spot) { unplaced++; return []; }
    const urgent = m.expiresAt && +m.expiresAt - Date.now() < 3 * 3600_000;
    return [{
      id: m.id, kind: urgent ? "random" : "main", pin: urgent ? "random" : "main", category: type || "mission", title: m.title, brief: m.brief,
      lat: spot.lat, lng: spot.lng, giverKey: m.giverKey, xpReward: m.xpReward, pts: m.pointsReward, status: m.status,
      imageUrl: optimizedAssetUrl(m.imageUrl), placeId: m.placeId, placeRequired: !m.placeId && !own, autoPlaced: auto, href: `/missions`,
    }];
  });

  return NextResponse.json({
    center, unplaced, safehouse: safehouses[0] ? { id: safehouses[0].id, name: safehouses[0].name, lat: safehouses[0].lat, lng: safehouses[0].lng } : null,
    blips: [...places, ...missionPins, ...captures.map((c) => ({ id: c.id, kind: "capture", pin: "capture", category: "capture", title: `${c.kind} capture`, lat: c.lat!, lng: c.lng!, href: "/captures" }))],
  });
}

import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { optimizedAssetUrl } from "../../../../lib/lifesium/images";
export const dynamic = "force-dynamic";
type Place = { lat: number; lng: number; label?: string };
function place(value: unknown): Place | null { if (!value || typeof value !== "object") return null; const p = value as Record<string, unknown>; const lat = Number(p.lat), lng = Number(p.lng); return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, label: String(p.label || "") } : null; }
export async function GET() {
  const prisma = getPrisma();
  const since = new Date(Date.now() - 7 * 86400000);
  const [home, savedPlaces, missions, captures] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "home_location" } }),
    prisma.lifePlace.findMany({ select: { id: true, name: true, mapType: true, lat: true, lng: true, regionKey: true, visitedCount: true } }),
    prisma.lifeMission.findMany({ where: { status: { in: ["proposed", "active"] } }, select: { id: true, title: true, brief: true, giverKey: true, type: true, mapType: true, placeId: true, regionKey: true, xpReward: true, status: true, expiresAt: true, location: true, imageUrl: true } }),
    prisma.lifeCapture.findMany({ where: { takenAt: { gte: since }, lat: { not: null }, lng: { not: null } }, select: { id: true, kind: true, lat: true, lng: true, takenAt: true } }),
  ]);
  const center = place(home?.value) || { lat: 7.8804, lng: 98.3923, label: "Phuket" };
  const places = savedPlaces.map((item) => ({ id: item.id, kind: item.mapType, title: item.name, lat: item.lat, lng: item.lng, placeId: item.id, regionKey: item.regionKey, visitedCount: item.visitedCount, href: null }));
  return NextResponse.json({ center, mapProvider: "maplibre", googleMapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY), blips: [
    { id: "player-home", kind: "home", title: "Home", lat: center.lat, lng: center.lng, href: null },
    ...missions.map((m) => { const location = place(m.location) || { lat: center.lat, lng: center.lng, label: m.mapType ? "Choose a place" : "Residence" }; return { id: m.id, kind: m.expiresAt && +m.expiresAt - Date.now() < 10800000 ? "urgent" : m.type || "challenge", title: m.title, brief: m.brief, giverKey: m.giverKey, xpReward: m.xpReward, status: m.status, imageUrl: optimizedAssetUrl(m.imageUrl), mapType: m.mapType, placeId: m.placeId, regionKey: m.regionKey, placeRequired: !m.placeId && Boolean(m.mapType), ...location, href: `/missions?missionId=${encodeURIComponent(m.id)}` }; }),
    ...captures.map((c) => ({ id: c.id, kind: "capture", title: `${c.kind} capture`, lat: c.lat, lng: c.lng, href: "/captures" })),
    ...places,
  ] });
}

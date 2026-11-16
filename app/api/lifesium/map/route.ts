import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
type Place = { lat: number; lng: number; label?: string };
function place(value: unknown): Place | null { if (!value || typeof value !== "object") return null; const p = value as Record<string, unknown>; const lat = Number(p.lat), lng = Number(p.lng); return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, label: String(p.label || "") } : null; }
export async function GET() {
  const prisma = getPrisma();
  const since = new Date(Date.now() - 7 * 86400000);
  const [home, saved, missions, captures] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "home_location" } }),
    prisma.setting.findUnique({ where: { key: "saved_places" } }),
    prisma.lifeMission.findMany({ where: { status: { in: ["proposed", "active"] } }, select: { id: true, title: true, brief: true, giverKey: true, type: true, xpReward: true, status: true, expiresAt: true, location: true, imageUrl: true } }),
    prisma.lifeCapture.findMany({ where: { takenAt: { gte: since }, lat: { not: null }, lng: { not: null } }, select: { id: true, kind: true, lat: true, lng: true, takenAt: true } }),
  ]);
  const center = place(home?.value) || { lat: 7.8804, lng: 98.3923, label: "Phuket" };
  const places = Array.isArray(saved?.value) ? saved.value.map(place).filter(Boolean) : [];
  return NextResponse.json({ center, blips: [
    { id: "player-home", kind: "home", title: "Home", lat: center.lat, lng: center.lng, href: null },
    ...missions.flatMap((m) => { const location = place(m.location); return location ? [{ id: m.id, kind: m.expiresAt && +m.expiresAt - Date.now() < 10800000 ? "urgent" : m.type || "mission", title: m.title, brief: m.brief, giverKey: m.giverKey, xpReward: m.xpReward, status: m.status, imageUrl: m.imageUrl, ...location, href: "/missions" }] : []; }),
    ...captures.map((c) => ({ id: c.id, kind: "capture", title: `${c.kind} capture`, lat: c.lat, lng: c.lng, href: "/captures" })),
    ...places.map((p, index) => ({ id: `place:${index}`, kind: "place", title: p!.label || "Saved place", lat: p!.lat, lng: p!.lng, href: null })),
  ] });
}

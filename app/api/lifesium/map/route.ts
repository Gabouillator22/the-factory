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
    prisma.lifeMission.findMany({ where: { status: "active" }, select: { id: true, title: true, expiresAt: true, location: true } }),
    prisma.lifeCapture.findMany({ where: { takenAt: { gte: since }, lat: { not: null }, lng: { not: null } }, select: { id: true, kind: true, lat: true, lng: true, takenAt: true } }),
  ]);
  const center = place(home?.value) || { lat: 13.7563, lng: 100.5018, label: "Bangkok" };
  const places = Array.isArray(saved?.value) ? saved.value.map(place).filter(Boolean) : [];
  return NextResponse.json({ center, blips: [
    ...missions.flatMap((m) => { const location = place(m.location); return location ? [{ id: m.id, kind: m.expiresAt && +m.expiresAt - Date.now() < 10800000 ? "urgent" : "mission", title: m.title, ...location, href: "/missions" }] : []; }),
    ...captures.map((c) => ({ id: c.id, kind: "capture", title: `${c.kind} capture`, lat: c.lat, lng: c.lng, href: "/captures" })),
    ...places.map((p, index) => ({ id: `place:${index}`, kind: "place", title: p!.label || "Saved place", lat: p!.lat, lng: p!.lng, href: null })),
  ] });
}

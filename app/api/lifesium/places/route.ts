import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";
const PLACE_TYPES = new Set(["home", "gym", "muay_thai", "pool", "coworking", "coffee", "beach", "restaurant", "market", "viewpoint", "office", "client"]);

export async function GET() {
  const places = await getPrisma().lifePlace.findMany({ orderBy: [{ favorite: "desc" }, { name: "asc" }] });
  return NextResponse.json(places);
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 160) : "";
  const lat = Number(body.lat), lng = Number(body.lng);
  const mapType = typeof body.mapType === "string" && PLACE_TYPES.has(body.mapType) ? body.mapType : "home";
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return NextResponse.json({ error: "Add a name and valid coordinates." }, { status: 400 });
  const regions = await getPrisma().lifeRegion.findMany({ select: { key: true, lat: true, lng: true } });
  const region = regions.sort((a, b) => Math.hypot(a.lat-lat, a.lng-lng) - Math.hypot(b.lat-lat, b.lng-lng))[0];
  const place = await getPrisma().lifePlace.create({ data: { id: crypto.randomUUID(), name, mapType, lat, lng, regionKey: region?.key, source: "manual" } });
  return NextResponse.json(place, { status: 201 });
}

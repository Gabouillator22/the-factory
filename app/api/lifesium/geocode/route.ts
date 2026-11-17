import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Address search for the safehouse. Sends only what Gabriel typed, nothing else, to OpenStreetMap Nominatim.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 200) || "";
  if (q.length < 3) return NextResponse.json({ results: [] });
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "lyfe-private-app/1.0" }, cache: "no-store" });
    if (!response.ok) throw new Error();
    const rows = (await response.json()) as { lat: string; lon: string; display_name: string }[];
    return NextResponse.json({ results: rows.map((row) => ({ lat: Number(row.lat), lng: Number(row.lon), label: row.display_name })) });
  } catch {
    return NextResponse.json({ error: "Address search is unavailable. Drop a pin on the map instead." }, { status: 502 });
  }
}

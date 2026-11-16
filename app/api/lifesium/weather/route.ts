import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 900;

const labels: Record<number, string> = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Rime fog", 51: "Drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Rain", 63: "Rain", 65: "Heavy rain", 71: "Snow", 73: "Snow", 75: "Heavy snow", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm" };

export async function GET() {
  const setting = await getPrisma().setting.findUnique({ where: { key: "home_location" } }).catch(() => null);
  const location = setting?.value && typeof setting.value === "object" ? setting.value as { lat?: number; lng?: number; label?: string } : null;
  const latitude = Number(location?.lat ?? 7.8804);
  const longitude = Number(location?.lng ?? 98.3923);
  const name = String(location?.label || "Phuket");
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return NextResponse.json({ error: "Home location is invalid" }, { status: 400 });
  try {
    const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m", timezone: process.env.LIFESIUM_TZ || "Asia/Bangkok" });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
    const payload = await response.json();
    return NextResponse.json({ location: name, current: { temperature: payload.current?.temperature_2m, feelsLike: payload.current?.apparent_temperature, humidity: payload.current?.relative_humidity_2m, wind: payload.current?.wind_speed_10m, isDay: Boolean(payload.current?.is_day), code: payload.current?.weather_code, label: labels[payload.current?.weather_code] || "Weather" }, updatedAt: payload.current?.time });
  } catch {
    return NextResponse.json({ location: name, current: null, unavailable: true }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
  }
}

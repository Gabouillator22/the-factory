import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import type { LifesiumConditions } from "../../../../lib/lifesium/conditions";

export const dynamic = "force-dynamic";
const zone = process.env.LIFESIUM_TZ || "Asia/Bangkok";
let cached: { until: number; value: LifesiumConditions } | null = null;
function nearestIndex(times: string[] = [], current?: string) {
  if (!times.length) return -1;
  if (current) {
    const exact = times.indexOf(current);
    if (exact >= 0) return exact;
    const localHour = current.slice(11, 16);
    const matchingHour = times.findIndex((value) => value.slice(11, 16) === localHour);
    if (matchingHour >= 0) return matchingHour;
  }
  const now = current ? new Date(current).getTime() : Date.now();
  let best = 0;
  for (let i = 1; i < times.length; i++)
    if (Math.abs(new Date(times[i]).getTime() - now) < Math.abs(new Date(times[best]).getTime() - now))
      best = i;
  return best;
}
async function getJson(url: string) {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
  return response.json();
}

export async function GET() {
  if (cached && cached.until > Date.now())
    return NextResponse.json(cached.value, { headers: { "Cache-Control": "no-store" } });
  const setting = await getPrisma()
    .setting.findUnique({ where: { key: "home_location" } })
    .catch(() => null);
  const home =
    setting?.value && typeof setting.value === "object"
      ? (setting.value as { lat?: number; lng?: number; label?: string })
      : {};
  const lat = Number(home.lat ?? 7.8804),
    lng = Number(home.lng ?? 98.3923),
    location = String(home.label || "Phuket");
  if (!Number.isFinite(lat) || !Number.isFinite(lng))
    return NextResponse.json({ error: "Home location is invalid." }, { status: 400 });
  const coord = `latitude=${lat}&longitude=${lng}`;
  const [forecastResult, marineResult, airResult] = await Promise.allSettled([
    getJson(
      `https://api.open-meteo.com/v1/forecast?${coord}&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,uv_index&daily=sunrise,sunset&timezone=${encodeURIComponent(zone)}&forecast_days=2`,
    ),
    getJson(
      `https://marine-api.open-meteo.com/v1/marine?${coord}&hourly=wave_height,wave_period&timezone=${encodeURIComponent(zone)}&forecast_days=2`,
    ),
    getJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?${coord}&hourly=pm2_5&timezone=${encodeURIComponent(zone)}&forecast_days=2`,
    ),
  ]);
  const unavailable: string[] = [];
  const forecast =
    forecastResult.status === "fulfilled" ? forecastResult.value : (unavailable.push("weather"), null);
  const marine =
    marineResult.status === "fulfilled" ? marineResult.value : (unavailable.push("marine"), null);
  const air = airResult.status === "fulfilled" ? airResult.value : (unavailable.push("air"), null);
  const currentTime = forecast?.current?.time;
  const hi = nearestIndex(forecast?.hourly?.time, currentTime),
    mi = nearestIndex(marine?.hourly?.time, currentTime),
    ai = nearestIndex(air?.hourly?.time, currentTime);
  const temperature = forecast?.current?.temperature_2m ?? null;
  const code = forecast?.current?.weather_code ?? null;
  const rain = hi < 0 ? null : (forecast?.hourly?.precipitation_probability?.[hi] ?? null);
  const uv = hi < 0 ? null : (forecast?.hourly?.uv_index?.[hi] ?? null);
  const waveHeight = mi < 0 ? null : (marine?.hourly?.wave_height?.[mi] ?? null);
  const wavePeriod = mi < 0 ? null : (marine?.hourly?.wave_period?.[mi] ?? null);
  const pm25 = ai < 0 ? null : (air?.hourly?.pm2_5?.[ai] ?? null);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hour12: false }).format(new Date()),
  );
  const thunderstorm = [95, 96, 99].includes(Number(code));
  const hourly = (forecast?.hourly?.time || [])
    .map((time: string, index: number) => ({
      time,
      temp: forecast?.hourly?.temperature_2m?.[index] ?? null,
      rain: forecast?.hourly?.precipitation_probability?.[index] ?? null,
      uv: forecast?.hourly?.uv_index?.[index] ?? null,
    }))
    .filter((row: { time: string }) => new Date(row.time).getTime() >= Date.now())
    .slice(0, 24);
  const result: LifesiumConditions = {
    location,
    updatedAt: new Date().toISOString(),
    weather: {
      temperature,
      code,
      precipitationProbability: rain,
      wind: forecast?.current?.wind_speed_10m ?? null,
      uv,
      sunrise: forecast?.daily?.sunrise?.[0] ?? null,
      sunset: forecast?.daily?.sunset?.[0] ?? null,
    },
    marine: { waveHeight, wavePeriod },
    air: { pm25 },
    verdicts: {
      seaOk: waveHeight !== null && waveHeight < 1.5 && !thunderstorm,
      rideOk: rain !== null && rain < 40 && pm25 !== null && pm25 < 55 && !thunderstorm,
      sunWindow: uv !== null && (uv < 8 || hour < 11 || hour >= 15),
    },
    ...(unavailable.length ? { unavailable } : {}),
    hourly,
  };
  cached = { value: result, until: Date.now() + 10 * 60_000 };
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
  });
}

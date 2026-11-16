"use client";
import useSWR from "swr";
import { Cloud, CloudRain, Sun, CloudSun, CloudLightning } from "lucide-react";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
function WeatherIcon({ code, isDay }: { code?: number; isDay?: boolean }) {
  const Icon = code === 0 ? Sun : code === 1 || code === 2 ? CloudSun : code === 95 || code === 96 || code === 99 ? CloudLightning : code === 51 || code === 53 || code === 55 || code === 61 || code === 63 || code === 65 || code === 80 || code === 81 || code === 82 ? CloudRain : Cloud;
  return <Icon className={`g-weather-icon ${isDay ? "is-day" : ""}`} size={18} aria-hidden="true" />;
}
export function WeatherWidget() {
  const { data } = useSWR("/api/lifesium/weather", fetcher, { refreshInterval: 900000, revalidateOnFocus: false });
  const current = data?.current;
  return <div className="g-weather" title={current ? `${data.location} · feels like ${current.feelsLike}° · wind ${current.wind} km/h` : "Weather unavailable"}>
    <WeatherIcon code={current?.code} isDay={current?.isDay} />
    <span className="g-weather-reading"><b>{current?.temperature != null ? `${Math.round(current.temperature)}°` : "—"}</b><small>{data?.location || "Phuket"} · {current?.label || "Loading weather"}</small></span>
  </div>;
}

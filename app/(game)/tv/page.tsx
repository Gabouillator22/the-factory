"use client";

import "./tv.css";
import { useEffect, useState } from "react";
import { Check, Maximize2, Radio, Sun, Waves, Zap } from "lucide-react";
import { ExecutionRings } from "../../../components/lifesium-day";
import type { TvPayload } from "../../../components/lyfe/tv/types";
import { showLog, showTelemetry } from "../../../components/lyfe/tv/rules";

const WMO: Record<number, string> = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  51: "Drizzle",
  61: "Rain",
  63: "Rain",
  80: "Showers",
  95: "Storm",
};
const money = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
const dateText = (date: Date, tz: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: tz }).format(date);
const timeText = (value: string, tz: string) =>
  dateText(new Date(value), tz, { hour: "2-digit", minute: "2-digit", hour12: false });

function Frame({
  code,
  title,
  children,
  className = "",
}: {
  code: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`cw-frame ${className}`}>
      <div className="cw-frame-head">
        <span>{code}</span>
        <strong>{title}</strong>
        <i />
      </div>
      {children}
    </section>
  );
}
function Stat({ value, label, tone }: { value: string | number; label: string; tone?: string }) {
  return (
    <div className={`cw-stat ${tone || ""}`}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
function StatusLamp({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className={`cw-lamp ${ok ? "ok" : "bad"}`}>
      <i />
      {label}
    </span>
  );
}
function Unit() {
  return (
    <div className="cw-unit" aria-label="LYFE operator unit">
      <svg viewBox="0 0 300 180" role="img">
        <path d="M30 130 120 94 165 30 220 94 270 130 205 119 165 150 124 119Z" />
        <path d="M120 94 165 101 205 119M165 30v71M165 101l-41 18M165 101l40 18" />
        <circle cx="165" cy="101" r="9" />
      </svg>
      <span>UNIT · OPERATOR</span>
    </div>
  );
}

export default function TvPage() {
  const [data, setData] = useState<TvPayload | null>(null);
  const [now, setNow] = useState(new Date());
  const [lastOk, setLastOk] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark" | "auto">("auto");
  const [drift, setDrift] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlTheme = params.get("theme");
    const saved = (() => {
      try {
        return localStorage.getItem("lyfe-tv-theme");
      } catch {
        return null;
      }
    })();
    if (urlTheme === "light" || urlTheme === "dark" || urlTheme === "auto") setTheme(urlTheme);
    else if (saved === "light" || saved === "dark" || saved === "auto") setTheme(saved);
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/tv", { cache: "no-store" });
        if (!response.ok) throw new Error();
        if (active) {
          setData(await response.json());
          setLastOk(Date.now());
        }
      } catch {
        /* keep the last real payload */
      }
    };
    void load();
    const poll = window.setInterval(load, 30_000);
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    const burn = window.setInterval(
      () => setDrift({ x: Math.round(Math.random() * 6 - 3), y: Math.round(Math.random() * 6 - 3) }),
      60_000,
    );
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "t")
        setTheme((current) => (current === "auto" ? "dark" : current === "dark" ? "light" : "auto"));
      if (event.key.toLowerCase() === "f") void document.documentElement.requestFullscreen?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      clearInterval(poll);
      clearInterval(clock);
      clearInterval(burn);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("lyfe-tv-theme", theme);
    } catch {
      /* storage is optional */
    }
  }, [theme]);
  const tz = data?.tz || "Asia/Bangkok";
  const cond = data?.conditions;
  const day = data?.day;
  const staleFor = lastOk ? Date.now() - lastOk : Infinity;
  const liveLabel =
    staleFor > 600_000
      ? "LINK DOWN"
      : staleFor > 120_000
        ? `STALE ${Math.round(staleFor / 60_000)} MIN`
        : "LIVE";
  const isLight =
    theme === "light" ||
    (theme === "auto" &&
      cond?.weather?.sunrise &&
      cond?.weather?.sunset &&
      now >= new Date(cond.weather.sunrise) &&
      now <= new Date(cond.weather.sunset));
  const todayEvents = data?.events?.filter((event) => event.date === data.today) || [];
  const nextEvent = todayEvents.filter((event) => !event.allDay).find((event) => new Date(event.start) > now);
  const telemetry = day && showTelemetry(day.history, day.xp30);
  const log = data?.log;
  const ticker = nextEvent
    ? `NEXT ${timeText(nextEvent.start, tz)} · ${nextEvent.title}`
    : day
      ? `${day.pct}% EXECUTED · ${day.left} LEFT`
      : liveLabel;
  const toggleTheme = () =>
    setTheme((current) => (current === "auto" ? "dark" : current === "dark" ? "light" : "auto"));
  return (
    <main
      className="cw"
      data-theme={isLight ? "light" : "dark"}
      style={{ transform: `translate(${drift.x}px, ${drift.y}px)` }}
    >
      <header className="cw-top">
        <div>
          <strong>LYFE // COMMAND</strong>
          <span>
            GAME DAY {day?.program?.day || "—"}/{day?.program?.total || "—"} · {tz}
          </span>
        </div>
        <div className="cw-link">
          <i className={liveLabel === "LIVE" ? "live" : "warn"} />
          {liveLabel}
        </div>
        <button type="button" onClick={toggleTheme}>
          THEME {theme.toUpperCase()}
        </button>
        <button
          type="button"
          aria-label="Fullscreen"
          onClick={() => void document.documentElement.requestFullscreen?.()}
        >
          <Maximize2 size={16} />
        </button>
      </header>
      <div className="cw-grid">
        <div className="cw-left">
          <Frame code="W-00" title="OPS CLOCK" className="cw-clock">
            <strong>
              {dateText(now, tz, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}
            </strong>
            <span>{dateText(now, tz, { weekday: "long", month: "long", day: "numeric" })}</span>
            <small>{data?.today || "CONNECTING"}</small>
          </Frame>
          {day?.five?.length || day?.morning?.length ? (
            <Frame code="W-03" title="TODAY">
              <div className="cw-list">
                {[
                  ...(day?.five || []).map((item: any) => ({ ...item, label: item.title })),
                  ...(day?.morning || []).map((item: any) => ({ ...item, label: item.label })),
                ].map((item: any) => (
                  <div key={item.id} className={item.done ? "done" : ""}>
                    <span>{item.done ? <Check size={16} /> : <i />}</span>
                    {item.label}
                  </div>
                ))}
              </div>
            </Frame>
          ) : null}
          {data?.work ? (
            <Frame code="W-07" title="BUSINESS">
              <div className="cw-business">
                <Stat
                  value={data.work.clientsActive}
                  label="CLIENTS ACTIVE"
                  tone={data.work.clientsActive === 0 ? "bad" : ""}
                />
                <Stat value={data.work.dmsToday} label="DMS TODAY" />
                <Stat
                  value={data.work.tasksLate}
                  label="LATE TASKS"
                  tone={data.work.tasksLate > 0 ? "bad" : ""}
                />
              </div>
              <div className="cw-spark">
                {data.work.dmSpark.map((point) => (
                  <i
                    key={point.day}
                    style={{ height: `${Math.max(6, point.sent * 12)}px` }}
                    title={`${point.day}: ${point.sent}`}
                  />
                ))}
              </div>
            </Frame>
          ) : null}
        </div>
        <div className="cw-center">
          {day ? (
            <Frame code="W-02" title="EXECUTION" className="cw-execution">
              <div className="cw-rings">
                <ExecutionRings data={day} />
              </div>
              <div className="cw-percent">
                {day.pct}
                <small>%</small>
              </div>
              <div className="cw-meta">
                <span>{day.rank}</span>
                <span>LVL {data?.character?.level || "—"}</span>
                <span>{money(data?.character?.points || 0)} PTS</span>
                <span>{day.streak}D STREAK</span>
              </div>
              <div className="cw-program">
                DAY {day.program.day}/{day.program.total}
                <i>
                  <b style={{ width: `${Math.min(100, (day.program.day / day.program.total) * 100)}%` }} />
                </i>
              </div>
            </Frame>
          ) : null}
          {telemetry ? (
            <Frame code="W-09" title="TELEMETRY">
              <div className="cw-bars">
                {day.history.map((point: any) => (
                  <i key={point.day} style={{ height: `${Math.max(3, point.pct)}%` }} />
                ))}
              </div>
              <div className="cw-telemetry-label">
                30 DAY EXECUTION · XP {day.xp30.reduce((sum: number, item: any) => sum + item.xp, 0)}
              </div>
            </Frame>
          ) : null}
          {data?.places?.length ? (
            <Frame code="W-04" title="TACTICAL MAP">
              <div className="cw-map">
                <div className="cw-cross" />
                {data.places.slice(0, 60).map((place) => (
                  <i
                    key={place.id}
                    style={{
                      left: `${(((place.lng - 98.2) * 100) % 92) + 4}%`,
                      top: `${(((7.98 - place.lat) * 100) % 82) + 6}%`,
                    }}
                    title={place.name}
                  />
                ))}
              </div>
            </Frame>
          ) : null}
        </div>
        <div className="cw-right">
          {cond ? (
            <Frame code="W-05" title="ENVIRONMENT">
              <div className="cw-weather">
                <strong>
                  {cond.weather.temperature == null ? "" : `${Math.round(cond.weather.temperature)}°`}
                </strong>
                <span>
                  {cond.weather.code == null ? "" : WMO[cond.weather.code] || "Weather"} · {cond.location}
                </span>
              </div>
              <div className="cw-hourly">
                {(cond.hourly || []).map((point: any) => (
                  <i
                    key={point.time}
                    style={{ height: `${Math.max(4, Number(point.rain || 0) * 0.55)}px` }}
                    title={`${timeText(point.time, tz)} · ${point.rain ?? ""}% rain`}
                  />
                ))}
              </div>
              <div className="cw-lamps">
                <StatusLamp label="SEA" ok={cond.verdicts.seaOk} />
                <StatusLamp label="RIDE" ok={cond.verdicts.rideOk} />
                <StatusLamp label="SUN" ok={cond.verdicts.sunWindow} />
              </div>
              <div className="cw-mini">
                <span>
                  <Sun size={15} /> UV {cond.weather.uv ?? ""}
                </span>
                <span>
                  <Waves size={15} /> {cond.marine.waveHeight ?? ""}m
                </span>
                <span>
                  <Zap size={15} /> PM2.5 {cond.air.pm25 ?? ""}
                </span>
              </div>
            </Frame>
          ) : null}
          {data?.campaigns?.length ? (
            <Frame code="W-06" title="CAMPAIGN RADAR">
              <div className="cw-campaigns">
                {data.campaigns.map((campaign) => (
                  <div key={campaign.key}>
                    <b>{campaign.name}</b>
                    <span>{campaign.goal || ""}</span>
                    <em>{campaign.daysLeft == null ? "" : `T-${campaign.daysLeft}D`}</em>
                  </div>
                ))}
              </div>
            </Frame>
          ) : null}
          <Frame code="W-08" title="OPERATOR UNIT">
            <Unit />
            <small className="cw-unit-status">
              {day ? `READINESS ${day.pct}% · ${day.streak}D STREAK` : "AWAITING SIGNAL"}
            </small>
          </Frame>
        </div>
      </div>
      <footer className="cw-log">
        {showLog(log) ? (
          <>
            <span>EVENT LOG</span>
            <div>
              {log?.slice(0, 4).map((item) => (
                <b key={`${item.at}-${item.text}`}>
                  {timeText(item.at, tz)} · {item.type.toUpperCase()} · {item.text}
                  {item.xp == null ? "" : ` · +${item.xp} XP`}
                </b>
              ))}
            </div>
            <i>▮</i>
          </>
        ) : (
          <>
            <span>STATUS</span>
            <div>{ticker}</div>
            <Radio size={16} />
          </>
        )}
      </footer>
    </main>
  );
}

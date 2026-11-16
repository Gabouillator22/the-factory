"use client";

import useSWR from "swr";
import { Star } from "lucide-react";
import { CountUp } from "./count-up";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
export function GtaHud({ compact = false }: { compact?: boolean }) {
  const { data } = useSWR("/api/lifesium/hud", fetcher, { refreshInterval: 30000 });
  const c = data?.character;
  const done = data?.streaks?.done || 0;
  const total = data?.streaks?.total || 0;
  const xp = Number(c?.xp || 0);
  const level = Number(c?.level || 1);
  return <aside className={`gta-hud gta-hud-header ${compact ? "is-compact" : ""}`} aria-label="L.Y.F.E status">
    <div><span className="gta-kicker">Cash</span><strong className="gta-ticker">{data?.cash == null ? "—" : <CountUp value={data.cash / 100} format={(n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)} />}</strong></div>
    <div className="gta-hud-xp"><span><b>Lv {level}</b> · {c?.rankTitle || "Rookie"}</span><i><em style={{ width: `${Math.min(100, (xp / Math.max(1, c?.xpToNext || 100)) * 100)}%` }} /></i><small>{xp}/{c?.xpToNext || 100} XP</small></div>
    <div><span className="gta-kicker">Streak</span><strong className="gta-ticker">{done}/{total}</strong></div>
    <div className="gta-heat" title="Rival pressure over the last 7 days"><span className="gta-kicker">Heat</span>{[0,1,2,3,4].map((star) => <Star key={star} size={13} fill={star < (data?.heat || 0) ? "currentColor" : "none"} className={star < (data?.heat || 0) ? "is-on" : ""} />)}</div>
  </aside>;
}

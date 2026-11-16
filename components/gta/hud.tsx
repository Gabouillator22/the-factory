"use client";

import useSWR from "swr";
import { Star } from "lucide-react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
export function GtaHud() {
  const { data: character } = useSWR("/api/lifesium/character", fetcher, { refreshInterval: 30000 });
  const { data: habits } = useSWR("/api/lifesium/habits", fetcher, { refreshInterval: 30000 });
  const { data: settings } = useSWR("/api/settings", fetcher);
  if (settings?.gta_hud === false) return null;
  const c = character?.character;
  const done = habits?.filter((habit: any) => habit.loggedToday).length || 0;
  const total = habits?.length || 0;
  const xp = Number(c?.xp || 0);
  const level = Number(c?.level || 1);
  return <aside className="gta-hud" aria-label="Lifesium status">
    <div><span className="gta-kicker">Cash</span><strong className="gta-ticker">—</strong></div>
    <div className="gta-hud-xp"><span><b>Lv {level}</b> · {c?.rankTitle || "Operator"}</span><i><em style={{ width: `${Math.min(100, (xp / Math.max(1, level * 100)) * 100)}%` }} /></i></div>
    <div><span className="gta-kicker">Streak</span><strong className="gta-ticker">{done}/{total}</strong></div>
    <div className="gta-heat" title="Complete missions to cool down"><span className="gta-kicker">Heat</span>{[0,1,2,3,4].map((star) => <Star key={star} size={13} fill="currentColor" className={star < 0 ? "is-on" : ""} />)}</div>
  </aside>;
}

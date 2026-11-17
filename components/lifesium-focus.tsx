"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowLeft, Expand, MapPinned, RadioTower, Target } from "lucide-react";
import { FactoryShell } from "./factory-shell";
import { Radio } from "./gta/radio";

const scenes = [
  { image: "/lifesium/focus/golden-hour.jpg", label: "NAI HARN · GOLDEN HOUR", mode: "RESET YOUR PACE" },
  { image: "/lifesium/focus/neon-phuket.jpg", label: "PHUKET · AFTER DARK", mode: "NIGHT SHIFT" },
  { image: "/lifesium/focus/focused-work.jpg", label: "THE WORKSPACE", mode: "DEEP WORK" },
  { image: "/lifesium/focus/gym.jpg", label: "THE GYM", mode: "TRAINING BLOCK" },
  { image: "/lifesium/focus/night-market.jpg", label: "PHUKET · NIGHT MARKET", mode: "MISSION COMPLETE" },
];
const fetcher = (url: string) => fetch(url).then((response) => response.json());

export function LifesiumFocus() {
  const root = useRef<HTMLDivElement>(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [transitioning, setTransitioning] = useState(true);
  const [clock, setClock] = useState("--:--");
  const { data: missions } = useSWR("/api/lifesium/missions?status=active", fetcher, { refreshInterval: 60000 });
  const { data: hud } = useSWR("/api/lifesium/hud", fetcher, { refreshInterval: 60000 });
  const mission = Array.isArray(missions) ? missions[0] : null;
  const scene = scenes[sceneIndex];
  const xpPercent = Math.min(100, ((hud?.character?.xp || 0) / Math.max(1, hud?.character?.xpToNext || 100)) * 100);
  const date = useMemo(() => new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Bangkok" }).format(new Date()), []);

  useEffect(() => {
    const refreshClock = () => setClock(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: process.env.NEXT_PUBLIC_LIFESIUM_TZ || "Asia/Bangkok" }).format(new Date()));
    refreshClock();
    const timer = window.setInterval(refreshClock, 15000);
    const splash = window.setTimeout(() => setTransitioning(false), 2600);
    const cycle = window.setInterval(() => {
      setTransitioning(true);
      window.setTimeout(() => { setSceneIndex((index) => (index + 1) % scenes.length); window.setTimeout(() => setTransitioning(false), 1500); }, 850);
    }, 90000);
    return () => { window.clearInterval(timer); window.clearInterval(cycle); window.clearTimeout(splash); };
  }, []);

  async function toggleFullscreen() {
    if (!root.current) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.current.requestFullscreen?.();
  }

  return <FactoryShell><div ref={root} className="lyfe-focus-screen" style={{ "--focus-image": `url('${scene.image}')` } as React.CSSProperties}>
    {scenes.map((item, index) => <div key={item.image} className={`lyfe-focus-backdrop ${index === sceneIndex ? "is-current" : ""}`} style={{ backgroundImage: `url('${item.image}')` }} aria-hidden="true" />)}
    <div className="lyfe-focus-vignette" aria-hidden="true" />
    <header className="lyfe-focus-top"><Link href="/today" aria-label="Back to live board"><ArrowLeft size={18}/><span>L.Y.F.E</span></Link><span className="lyfe-focus-live"><i/> LIVE WORLD · PHUKET</span><button type="button" onClick={() => void toggleFullscreen()} aria-label="Toggle fullscreen"><Expand size={17}/><span>FULL SCREEN</span></button></header>
    <main className="lyfe-focus-grid"><section className="lyfe-focus-clock"><p className="lyfe-focus-kicker">{scene.label}</p><time>{clock}</time><p>{date} · {scene.mode}</p><div className="lyfe-focus-xp"><span><b>{hud?.character?.codename || "PLAYER"}</b><span>LEVEL {hud?.character?.level || 1} · {hud?.character?.rankTitle || "ROOKIE"}</span></span><div><i style={{ width: `${xpPercent}%` }}/></div><small>{hud?.character?.xp || 0} / {hud?.character?.xpToNext || 100} XP</small></div></section>
      <section className="lyfe-focus-mission"><p className="lyfe-focus-kicker"><Target size={14}/> CURRENT MISSION</p>{mission ? <><h1>{mission.title}</h1><p>{mission.brief || mission.description || "Stay on objective. One clean move at a time."}</p><div className="lyfe-focus-reward"><span>+{mission.xpReward || 0} XP</span><span>{mission.domain || "ACTIVE OP"}</span></div></> : <><h1>Choose your next move.</h1><p>Your active mission will appear here as soon as you accept the call.</p></>}<Link href="/missions">OPEN MISSION BOARD <span>↗</span></Link></section>
      <section className="lyfe-focus-radio"><div className="lyfe-focus-radio-label"><RadioTower size={15}/><span>VICE CITY RADIO</span></div><Radio compact/></section>
      <Link href="/map" className="lyfe-focus-map-link"><MapPinned size={17}/><span>OPEN PHUKET MAP</span><span>↗</span></Link>
    </main>
    <footer className="lyfe-focus-footer"><span>SECOND SCREEN MODE</span><span>YOUR LIFE. YOUR NEXT MISSION.</span><span>ESC TO EXIT FULL SCREEN</span></footer>
    <div className={`lyfe-focus-transition ${transitioning ? "is-visible" : ""}`} aria-hidden="true"><div><span className="lyfe-focus-transition-title">{scene.label}</span><span className="lyfe-focus-transition-subtitle">{scene.mode}</span><div className="lyfe-focus-progress"><i/></div><small>LOADING WORLD</small></div></div>
  </div></FactoryShell>;
}

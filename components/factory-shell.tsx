"use client";

import useSWR from "swr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, BriefcaseBusiness, Clapperboard, Map, Menu, Newspaper, Search, Settings2, Swords, UserRound, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { OverlayStage } from "./gta/overlay-stage";
import { GtaHud } from "./gta/hud";
import { NotificationBell } from "./notification-bell";
import { PauseMenu, usePauseMenu } from "./gta/pause-menu";
import { WeatherWidget } from "./gta/weather-widget";
import { PhonePanel } from "./gta/phone";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const dock = [
  { id: "LIVE", href: "/today", Icon: Activity, title: "Live board" },
  { id: "MAP", href: "/map", Icon: Map, title: "Map" },
  { id: "MISSIONS", href: "/missions", Icon: Swords, title: "Missions" },
  { id: "BUSINESS", href: "/clients", Icon: BriefcaseBusiness, title: "Business" },
  { id: "CONTENT", href: "/studio", Icon: Clapperboard, title: "Content Factory" },
  { id: "STATS", href: "/character", Icon: UserRound, title: "Stats" },
  { id: "BRIEF", href: "/cast", Icon: Newspaper, title: "Brief" },
  { id: "SETTINGS", href: "/settings", Icon: Settings2, title: "Settings" },
];

export function FactoryShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useSWR("/api/db", fetcher);
  const { open, setOpen } = usePauseMenu();
  const [clock, setClock] = useState("");
  useEffect(() => {
    const update = () => setClock(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
    update(); const timer = window.setInterval(update, 15000); return () => window.clearInterval(timer);
  }, []);
  const currentTab = path.startsWith("/map") ? "MAP" : ["/missions", "/habits", "/captures"].some((p) => path.startsWith(p)) ? "MISSIONS" : ["/clients", "/tasks", "/projects", "/revenue", "/agenda", "/alerts", "/pilotage"].some((p) => path.startsWith(p)) ? "BUSINESS" : ["/studio", "/analytics", "/pillars", "/ideas", "/platforms", "/production", "/automation", "/research", "/scraped", "/veille"].some((p) => path.startsWith(p)) ? "CONTENT" : ["/character", "/body", "/finance", "/properties"].some((p) => path.startsWith(p)) ? "STATS" : ["/cast", "/news"].some((p) => path.startsWith(p)) ? "BRIEF" : path.startsWith("/settings") ? "SETTINGS" : "LIVE";
  return <div className="sky-layout min-h-screen bg-[var(--bg-base)]">
    <OverlayStage /><PhonePanel /><PauseMenu open={open} onClose={() => setOpen(false)} initialTab={currentTab} />
    <aside className="gta-dock glass-nav" aria-label="Game navigation">
      <button className="gta-dock-logo" onClick={() => setOpen(true)} aria-label="Open pause menu"><span>L</span></button>
      <nav>{dock.map(({ id, href, Icon, title }) => <Link key={id} href={href} title={title} aria-label={title} aria-current={currentTab === id ? "page" : undefined} className={`gta-dock-link ${currentTab === id ? "is-active" : ""}`}><Icon size={20} strokeWidth={1.7} /><span>{id}</span></Link>)}</nav>
      <button className="gta-dock-menu" onClick={() => setOpen(true)} aria-label="Pause menu"><Menu size={20} /><span>MENU</span></button>
    </aside>
    <main className="min-h-screen md:ml-[80px]">
      <header className="glass-nav sticky top-0 z-20 flex min-h-[72px] items-center justify-between rounded-none border-x-0 border-t-0 px-6 max-md:px-3">
        <div className="flex min-w-0 items-center gap-3">
          <button className="glass-control grid h-9 w-9 place-items-center rounded-xl md:hidden" type="button" aria-label="Pause menu" onClick={() => setOpen(true)}><Menu size={17} /></button>
          <button className="glass-control hidden items-center gap-2 rounded-xl px-3 py-2 text-xs text-white/55 lg:flex" type="button" onClick={() => window.dispatchEvent(new Event("factory:open-search"))}><Search size={15} /><span>Search</span><kbd className="mono ml-3 rounded border border-white/10 px-1.5 py-0.5 text-[10px]">⌘K</kbd></button>
          <span className="hidden text-xs font-semibold tracking-[.12em] text-white/50 sm:block">{path === "/" ? "LIVE" : path.split("/")[1]?.replace(/-/g, " ").toUpperCase()}</span>
        </div>
        <div className="flex items-center gap-2"><GtaHud compact/><NotificationBell /><span className="gta-clock hidden sm:block">{clock || "--:--"}</span><WeatherWidget /><button className="glass-control hidden items-center gap-2 rounded-xl px-3 py-2 text-xs text-accent sm:flex" type="button" onClick={() => window.dispatchEvent(new Event("factory:open-capture"))}><Plus size={15} />Capture</button><span className="hidden text-[10px] text-white/35 xl:block">{data ? `${data.pieces || 0} pieces` : "System live"}</span></div>
      </header>
      <div className="sky-page-content min-w-0 p-8 max-md:p-4">{children}</div>
      <nav className="gta-mobile-dock" aria-label="Game navigation"><Link href="/today"><Activity/>LIVE</Link><Link href="/map"><Map/>MAP</Link><Link href="/missions"><Swords/>MISSIONS</Link><Link href="/cast"><Bell/>BRIEF</Link><button onClick={()=>setOpen(true)}><Menu/>MENU</button></nav>
    </main>
  </div>;
}

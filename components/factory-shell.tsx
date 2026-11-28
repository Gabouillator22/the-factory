"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search, Map, LayoutDashboard, Command, ChevronDown,
  ChevronLeft, Menu, X, UserRound, Plus, BriefcaseBusiness, ShoppingBag, History, Trophy, Settings,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import AutonomyToggle from "./autonomy-toggle";
import { OverlayStage } from "./gta/overlay-stage";
import { GtaHud } from "./gta/hud";
import { NotificationBell } from "./notification-bell";
import { WeatherWidget } from "./gta/weather-widget";
import { Wordmark } from "./gta/wordmark";
import { CaptureSheet } from "./capture-sheet";
import { NotificationStack } from "./gta/notification-stack";
import { LyfeDock } from "./lyfe-dock";
import { LyfeAppShell } from "./lyfe/app-shell";

declare global {
  interface Window {
    __factoryShellMounts?: number;
  }
}

const lifeGroups = [
  { name: "Today", icon: LayoutDashboard, links: [{ label: "Today", href: "/today" }], section: "L.Y.F.E" },
  { name: "Campaigns", icon: Trophy, links: [{ label: "Campaigns", href: "/campaigns" }], section: "L.Y.F.E" },
  { name: "Map", icon: Map, links: [{ label: "Map", href: "/map" }], section: "L.Y.F.E" },
  { name: "Shop", icon: ShoppingBag, links: [{ label: "Shop", href: "/shop" }], section: "L.Y.F.E" },
  { name: "History", icon: History, links: [{ label: "History", href: "/history" }], section: "L.Y.F.E" },
  { name: "Me", icon: UserRound, links: [{ label: "Me", href: "/character" }], section: "L.Y.F.E" },
];
const businessGroups = [
  { name: "Business OS", icon: BriefcaseBusiness, links: [{ label: "Work", href: "/tasks" }, { label: "Calendar", href: "/agenda" }, { label: "Clients", href: "/clients" }, { label: "Projects", href: "/projects" }, { label: "Revenue", href: "/revenue" }, { label: "Alerts", href: "/alerts" }], section: "BUILD" },
  { name: "Settings", icon: Settings, links: [{ label: "Settings", href: "/settings" }], section: "BUILD" },
];

export function FactoryShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [tabletRail, setTabletRail] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const groups = useMemo(() => [...lifeGroups, ...businessGroups], []);
  const [open, setOpen] = useState<string[]>([]);
  const [clock, setClock] = useState("--:--");
  const [mountCount, setMountCount] = useState(0);
  useEffect(() => {
    window.__factoryShellMounts = (window.__factoryShellMounts || 0) + 1;
    setMountCount(window.__factoryShellMounts);
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px) and (max-width: 1023px)");
    const update = () => setTabletRail(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const openNavigation = () => setMobileOpen(true);
    window.addEventListener("factory:open-navigation", openNavigation);
    return () => window.removeEventListener("factory:open-navigation", openNavigation);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
    setOpen((current) => current.length ? current : groups.filter((group) => group.links.some((link) => path === link.href.split("?")[0] || path.startsWith(`${link.href.split("?")[0]}/`))).map((group) => group.name));
  }, [path, groups]);
  useEffect(() => { const update = () => setClock(new Intl.DateTimeFormat("en-GB", { timeZone: process.env.NEXT_PUBLIC_LIFESIUM_TZ || "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date())); update(); const timer = window.setInterval(update, 15000); return () => window.clearInterval(timer); }, []);
  const onNavKey = (event: React.KeyboardEvent<HTMLElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End", "ArrowRight", "ArrowLeft"];
    if (!keys.includes(event.key)) return;
    const current = document.activeElement as HTMLElement | null;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const expanded = current?.getAttribute("aria-expanded");
      if (expanded !== null && expanded !== undefined && ((event.key === "ArrowRight" && expanded === "false") || (event.key === "ArrowLeft" && expanded === "true"))) { event.preventDefault(); current?.click(); }
      return;
    }
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
    if (!items.length) return;
    event.preventDefault();
    const index = current ? items.indexOf(current) : -1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? (index + 1) % items.length : (index <= 0 ? items.length - 1 : index - 1);
    items[next]?.focus();
  };
  const active = (href: string) => path === href.split("?")[0] || path.startsWith(`${href.split("?")[0]}/`);
  const isLyfeScreen = ["/today", "/plan", "/map", "/body", "/shop", "/history", "/character", "/campaigns"].some((route) => path === route || path.startsWith(`${route}/`));
  const compact = !mobileOpen && (collapsed || tabletRail);
  const toggleNavigationSize = () => {
    if (window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) setTabletRail((value) => !value);
    else setCollapsed((value) => !value);
  };
  if (path === "/login" || path.startsWith("/setup-required") || path === "/tv") return <>{children}</>;
  return (
    <div className={`sky-layout min-h-screen bg-[var(--bg-base)]${isLyfeScreen ? " is-lyfe-screen" : ""}`} data-testid="factory-shell" data-shell-mount-count={mountCount}>
      {!isLyfeScreen && <OverlayStage />}
      <CaptureSheet />
      {!isLyfeScreen && <NotificationStack />}
      {mobileOpen && <button className="sky-mobile-scrim fixed inset-0 z-20 md:hidden" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="primary-navigation" className={`glass-nav fixed inset-y-4 left-4 z-30 flex flex-col rounded-[28px] transition-all duration-300 ${compact ? "w-[76px]" : "w-[252px]"} max-md:left-2 max-md:w-[252px] ${mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-[110%]"}`}>
        <div className="flex h-[82px] items-center gap-3 px-5">
          <Link href="/today" prefetch={!isLyfeScreen} className={`flex min-w-0 items-center gap-3 ${compact ? "justify-center" : ""}`} aria-label="L.Y.F.E home">
            {compact ? <Wordmark compact /> : <span className="min-w-0"><Wordmark className="block"/><small className="lyfe-tagline mt-1 block">Leverage Your Full Existence</small></span>}
          </Link>
          <button className="ml-auto rounded-lg p-2 text-white/40 hover:bg-white/[.06] hover:text-white md:hidden" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={17} /></button>
        </div>
        <nav className="scrollbar lyfe-nav min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3" aria-label="Primary navigation" onKeyDown={onNavKey}>
          {groups.map((group, index) => {
            const groupActive = group.links.some((link) => active(link.href));
            const expanded = open.includes(group.name);
            const previous = index ? groups[index - 1].section : "";
            return <section key={group.name} className="mb-2">
              {group.section !== previous && <p className={`label mb-2 mt-4 px-3 ${compact ? "hidden" : ""}`}>{group.section}</p>}
              {group.links.length === 1 ? <Link href={group.links[0].href} prefetch={!isLyfeScreen} onClick={() => setMobileOpen(false)} aria-label={compact ? group.name : undefined} aria-current={groupActive ? "page" : undefined} className={`glass-control flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm ${groupActive ? "border-accent/50 text-accent" : "text-white/65"} ${compact ? "justify-center" : ""}`} title={compact ? group.name : undefined}><group.icon size={17} strokeWidth={1.8}/>{!compact && <span className="min-w-0 flex-1 truncate">{group.name}</span>}</Link> : <div className="flex gap-1"><Link href={group.links[0].href} prefetch={!isLyfeScreen} onClick={() => setMobileOpen(false)} aria-label={compact ? group.name : undefined} aria-current={groupActive ? "page" : undefined} className={`glass-control flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm ${groupActive ? "border-accent/50 text-accent" : "text-white/65"} ${compact ? "justify-center" : ""}`}><group.icon size={17} strokeWidth={1.8}/>{!compact && <span className="min-w-0 flex-1 truncate">{group.name}</span>}</Link>{!compact && <button type="button" aria-label={`Show ${group.name} pages`} aria-expanded={expanded} onClick={() => setOpen((current) => expanded ? current.filter((x) => x !== group.name) : [...current, group.name])} className="glass-control rounded-xl px-2 text-white/60"><ChevronDown size={14} className={expanded ? "rotate-180 transition-transform" : "transition-transform"}/></button>}</div>}
              {expanded && !compact && <div className="ml-3 mt-1 border-l border-white/10 pl-3">{group.links.map((link) => <Link key={link.href} href={link.href} prefetch={!isLyfeScreen} onClick={() => setMobileOpen(false)} className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${active(link.href) ? "bg-accent/10 text-accent" : "text-white/45 hover:bg-white/[.05] hover:text-white"}`}><span>{link.label}</span>{"count" in link && typeof link.count === "number" ? <small className="mono text-[10px] opacity-60">{link.count}</small> : null}</Link>)}</div>}
            </section>;
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <AutonomyToggle />
          {!compact && <div className="mt-3 flex items-center gap-2 px-2 text-xs text-white/50"><span className="live-indicator-dot" />L.Y.F.E board<span className="ml-auto mono text-[10px] text-white/35">Private</span></div>}
          <button type="button" onClick={toggleNavigationSize} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs text-white/40 hover:bg-white/[.05] hover:text-white max-md:hidden" aria-label={compact ? "Expand navigation" : "Collapse navigation"}>{compact ? "→" : <><ChevronLeft size={14} />Collapse</>}</button>
        </div>
      </aside>
      <main className={`min-h-screen transition-[margin] duration-300 ${compact ? "md:ml-[100px]" : "md:ml-[276px]"}`}>
        {!isLyfeScreen && <header className="glass-nav sticky top-0 z-20 flex min-h-[82px] items-center justify-between rounded-none border-x-0 border-t-0 px-8 max-md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button className="glass-control grid h-10 w-10 place-items-center rounded-xl md:hidden" type="button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={17} /></button>
            <button className="glass-control hidden items-center gap-1 rounded-xl px-3 py-2 text-xs text-white/55 md:flex" type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.assign("/"); }}><ChevronLeft size={15} />Back</button>
            <button className="glass-control hidden items-center gap-2 rounded-xl px-3 py-2 text-xs text-white/55 lg:flex" type="button" onClick={() => window.dispatchEvent(new Event("factory:open-search"))}><Search size={15} /><span>Search L.Y.F.E</span><kbd className="mono ml-4 rounded border border-white/10 px-1.5 py-0.5 text-[10px]"><Command size={10} />K</kbd></button>
            <span className="hidden text-sm font-medium capitalize text-white/75 sm:block">{path === "/" ? "Overview" : path.split("/")[1]?.replace(/-/g, " ")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="lyfe-hud-header"><GtaHud compact /></div>
            <NotificationBell />
            <span className="gta-clock hidden sm:block">{clock}</span>
            <span className="hidden xl:block"><WeatherWidget /></span>
            <span className="hidden items-center gap-2 text-xs text-white/45 lg:flex"><span className="live-indicator-dot" />System live</span>
            <button className="glass-control hidden items-center gap-2 rounded-xl px-3 py-2 text-xs text-accent sm:flex" type="button" onClick={() => window.dispatchEvent(new Event("factory:open-capture"))}><Plus size={15} />Capture</button>
            <button className="glass-control grid h-10 w-10 place-items-center rounded-xl md:hidden" type="button" aria-label="Search" onClick={() => window.dispatchEvent(new Event("factory:open-search"))}><Search size={16} /></button>
          </div>
        </header>}
        <div className="sky-page-content min-w-0 p-8 max-md:p-4">{isLyfeScreen ? <LyfeAppShell>{children}</LyfeAppShell> : children}</div>
        {!isLyfeScreen && <LyfeDock />}
      </main>
    </div>
  );
}

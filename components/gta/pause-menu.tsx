"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, BriefcaseBusiness, CalendarDays, Camera, Clapperboard, Dumbbell, FileText, House, Map, Newspaper, Settings2, Shield, Swords, UserRound, Users, WalletCards, X, LayoutDashboard } from "lucide-react";

const tabs = [
  { id: "MAP", icon: Map, items: [{ label: "Open the city map", href: "/map" }] },
  { id: "LIVE", icon: Activity, items: [{ label: "Live board", href: "/today" }] },
  { id: "MISSIONS", icon: Swords, items: [{ label: "Missions", href: "/missions" }, { label: "Habits", href: "/habits" }, { label: "Captures", href: "/captures" }] },
  { id: "BUSINESS", icon: BriefcaseBusiness, items: [{ label: "Clients", href: "/clients" }, { label: "Tasks", href: "/tasks" }, { label: "Projects", href: "/projects" }, { label: "Revenue", href: "/revenue" }, { label: "Calendar", href: "/agenda" }, { label: "Alerts", href: "/alerts" }] },
  { id: "CONTENT", icon: Clapperboard, items: [{ label: "Studio", href: "/studio" }, { label: "Analytics", href: "/analytics" }, { label: "Pillars", href: "/pillars" }, { label: "Ideas", href: "/ideas" }, { label: "Platforms", href: "/platforms" }, { label: "Production", href: "/production" }, { label: "Automation", href: "/automation" }, { label: "Research", href: "/research" }] },
  { id: "STATS", icon: UserRound, items: [{ label: "Character", href: "/character" }, { label: "Cast", href: "/cast" }, { label: "Body", href: "/body" }, { label: "Finance", href: "/finance" }, { label: "Properties", href: "/properties" }] },
  { id: "BRIEF", icon: Newspaper, items: [{ label: "The Weekly", href: "/news" }, { label: "Cast messages", href: "/cast" }, { label: "Notifications", href: "#notifications" }] },
  { id: "SETTINGS", icon: Settings2, items: [{ label: "Settings", href: "/settings" }, { label: "AI providers", href: "/settings/ai" }, { label: "Portrait", href: "/settings/cast" }] },
] as const;

export function usePauseMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const openOnRequest = () => setOpen(true);
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen((value) => !value);
      else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "m") { event.preventDefault(); setOpen(true); }
    };
    window.addEventListener("factory:open-pause", openOnRequest);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("factory:open-pause", openOnRequest); window.removeEventListener("keydown", key); };
  }, []);
  return { open, setOpen };
}

export function PauseMenu({ open, onClose, initialTab = "LIVE" }: { open: boolean; onClose: () => void; initialTab?: string }) {
  const [tab, setTab] = useState(initialTab);
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const current = tabs.find((item) => item.id === tab) || tabs[1];
  const motionProps = reduceMotion ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.16 } };
  useEffect(() => { if (open) { setTab(initialTab); setCursor(0); } }, [open, initialTab]);
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const index = tabs.findIndex((item) => item.id === tab); setTab(tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length].id); setCursor(0); }
      if (event.key === "ArrowDown") { event.preventDefault(); setCursor((value) => Math.min(value + 1, current.items.length - 1)); }
      if (event.key === "ArrowUp") { event.preventDefault(); setCursor((value) => Math.max(0, value - 1)); }
      if (event.key === "Enter") { const target = current.items[cursor]; if (target?.href === "#notifications") { onClose(); window.dispatchEvent(new Event("factory:open-notifications")); } else if (target) window.location.assign(target.href); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, tab, cursor, current, onClose]);
  const tabIndex = useMemo<string[]>(() => tabs.map((item) => item.id), []);
  return <AnimatePresence>{open && <motion.div {...motionProps} className="gta-pause-backdrop" role="dialog" aria-modal="true" aria-label="Pause menu" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="gta-pause-menu">
      <div className="gta-pause-top"><span className="gta-pause-brand"><Shield size={18} /> LIFESIUM</span><button className="gta-pause-close" onClick={onClose} aria-label="Close pause menu"><X size={18} /></button></div>
      <div className="gta-pause-tabs" role="tablist" aria-label="Game menu">{tabs.map((item) => <button role="tab" aria-selected={item.id === tab} className={item.id === tab ? "is-active" : ""} key={item.id} onClick={() => { setTab(item.id); setCursor(0); }}><item.icon size={15} /><span>{item.id}</span><i /></button>)}</div>
      <div className="gta-pause-content"><div className="gta-pause-heading"><p className="eyebrow">PAUSED · PHUKET</p><h1>{tab}</h1></div><div className="gta-pause-grid" ref={listRef}>
        {current.items.map((item, index) => <Link key={item.href} href={item.href} prefetch onClick={(event) => { if (item.href === "#notifications") { event.preventDefault(); onClose(); window.dispatchEvent(new Event("factory:open-notifications")); } else onClose(); }} onMouseEnter={() => setCursor(index)} className={`gta-pause-item ${index === cursor ? "is-selected" : ""}`}><span className="gta-pause-item-icon">{item.href === "/map" ? <Map/> : item.href === "/today" ? <LayoutDashboard/> : item.href === "/missions" ? <Swords/> : item.href === "/habits" ? <Dumbbell/> : item.href === "/captures" ? <Camera/> : item.href === "/clients" ? <Users/> : item.href === "/tasks" ? <CalendarDays/> : item.href === "/projects" ? <House/> : item.href === "/revenue" ? <WalletCards/> : item.href === "/agenda" ? <CalendarDays/> : item.href === "/alerts" ? <Shield/> : item.href === "/news" ? <FileText/> : item.href === "/cast" ? <Users/> : item.href === "/settings" ? <Settings2/> : <Activity/>}</span><span>{item.label}</span><span className="gta-pause-arrow">›</span></Link>)}
      </div></div>
      <footer className="gta-pause-help"><span>← → Sections</span><span>↑ ↓ Select</span><span>↵ Open</span><span>ESC Resume</span><span>{tabIndex.indexOf(tab) + 1}/8</span></footer>
    </div>
  </motion.div>}</AnimatePresence>;
}

"use client";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { Bell, X } from "lucide-react";
import { useGtaOverlayStore } from "../lib/gta/overlay-store";
import { usePathname } from "next/navigation";
import { CastFace } from "./gta/cast-face";

type Item = { id: string; kind: string; payload: Record<string, unknown>; readAt: string | null; createdAt: string };
const fetcher = (url: string) => fetch(url).then((response) => response.json());
const isCast = (item: Item) => Boolean(item.payload?.giver_key || item.payload?.giverKey) || ["cast_call", "mission_proposed"].includes(item.kind);

export function NotificationBell() {
  const { data, mutate } = useSWR<{ items: Item[]; unread: number }>("/api/notifications", fetcher, { refreshInterval: 30000 });
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"All" | "Cast" | "Business">("All");
  const pathname = usePathname();
  const enqueue = useGtaOverlayStore((state) => state.enqueue);
  useEffect(() => {
    const openFromMenu = () => setOpen(true);
    window.addEventListener("factory:open-notifications", openFromMenu);
    return () => window.removeEventListener("factory:open-notifications", openFromMenu);
  }, []);
  useEffect(() => {
    if (!data?.items?.length) return;
    let played = false;
    for (const item of data.items) {
      if (item.readAt || !["level_up", "mission_proposed", "cast_call"].includes(item.kind)) continue;
      const key = `lifesium-overlay:${item.id}`;
      if (localStorage.getItem(key)) continue;
      localStorage.setItem(key, "1");
      if (played || pathname === "/today") continue;
      played = true;
      const payload = item.payload || {};
      enqueue({ scene: item.kind === "level_up" ? "level_up" : "mission_start", title: String(payload.title || (item.kind === "level_up" ? "LEVEL UP" : "THE CALL")), subtitle: String(payload.message || payload.brief || ""), portraitUrl: typeof payload.portrait_url === "string" ? payload.portrait_url : undefined });
    }
  }, [data?.items, enqueue, pathname]);
  async function mark(id?: string) {
    await fetch("/api/notifications", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }) });
    await mutate();
  }
  const items = (data?.items || []).filter((item) => tab === "All" || (tab === "Cast" ? isCast(item) : !isCast(item)));
  return <div className="notification-anchor">
    <button className="glass-control notification-trigger" type="button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen(!open)}><Bell size={17} />{Boolean(data?.unread) && <span className="notification-count">{data!.unread}</span>}</button>
    {open && <div className="glass notification-panel" role="dialog" aria-label="Notifications">
      <div className="notification-heading"><strong>Notifications</strong><button aria-label="Close notifications" onClick={() => setOpen(false)}><X size={16} /></button></div>
      <div className="notification-tabs">{(["All", "Cast", "Business"] as const).map((name) => <button key={name} className={tab === name ? "selected" : ""} onClick={() => setTab(name)}>{name}</button>)}</div>
      <div className="notification-list">{items.length === 0 && <p className="muted">No notifications yet.</p>}{items.map((item) => { const key = item.payload?.speaker_key || item.payload?.giver_key || item.payload?.giverKey || "player"; return <button className={`notification-item ${item.readAt ? "read" : ""}`} key={item.id} onClick={() => mark(item.id)}><CastFace keyName={String(key)} size={44}/><span><strong>{String(item.payload?.title || item.kind.replaceAll("_", " "))}</strong><small>{String(item.payload?.message || item.payload?.brief || new Date(item.createdAt).toLocaleString())}</small></span>{!item.readAt && <i />}</button>; })}</div>
      <button className="notification-mark" onClick={() => mark()}>Mark all read</button>
    </div>}
  </div>;
}

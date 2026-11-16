"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useSWR from "swr";
import { Bell, X } from "lucide-react";

type Item = { id: string; kind: string; payload: Record<string, unknown>; readAt: string | null; createdAt: string };
const fetcher = (url: string) => fetch(url).then((response) => response.json());
function target(item: Item) { return item.kind.includes("mission") || item.kind === "cast_call" ? "/missions" : item.kind === "cast_message" ? "/cast" : item.kind.includes("business") ? "/alerts" : "/today"; }
export function NotificationStack() {
  const { data, mutate } = useSWR<{ items: Item[] }>("/api/notifications", fetcher, { refreshInterval: 30000, keepPreviousData: true });
  const [visible, setVisible] = useState<Item[]>([]);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    const fresh = (data?.items || []).filter((item) => { if (item.readAt || localStorage.getItem(`lifesium-stack:${item.id}`)) return false; return Date.now() - new Date(item.createdAt).getTime() < 86400000; }).slice(0, 3);
    if (!fresh.length) return;
    fresh.forEach((item) => localStorage.setItem(`lifesium-stack:${item.id}`, "1"));
    setVisible(fresh);
    const timer = window.setTimeout(() => setVisible([]), 6000);
    return () => window.clearTimeout(timer);
  }, [data?.items]);
  async function dismiss(item: Item) { setVisible((current) => current.filter((entry) => entry.id !== item.id)); await fetch("/api/notifications", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: item.id }) }); mutate(); }
  return <div className="gta-notification-stack" aria-live="polite">{visible.length === 0 && data?.items?.some((item) => !item.readAt) && <Link className="gta-stack-inbox" href="/cast"><Bell size={13}/>{data.items.filter((item) => !item.readAt).length} new updates</Link>}<AnimatePresence>{visible.map((item) => <motion.article key={item.id} initial={reduceMotion ? false : { opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }} className="gta-stack-card"><Link href={target(item)} onClick={() => void dismiss(item)}>{typeof item.payload?.portrait_url === "string" ? <img src={item.payload.portrait_url} alt=""/> : <span className="gta-stack-face">{String(item.payload?.giver_key || item.kind).slice(0, 1).toUpperCase()}</span>}<span><small>{String(item.payload?.title || item.kind.replaceAll("_", " "))}</small><b>{String(item.payload?.message || item.payload?.brief || "Your next update is ready.")}</b></span></Link><button type="button" aria-label="Dismiss notification" onClick={() => void dismiss(item)}><X size={14}/></button></motion.article>)}</AnimatePresence></div>;
}

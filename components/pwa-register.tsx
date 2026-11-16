"use client";
import { useEffect } from "react";

const SEEN_KEY = "lyfe_notif_seen";
/** Registers the service worker and, while the app is open but hidden, turns new in-app notifications into system notifications. */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let stopped = false;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    const tick = async () => {
      try {
        const response = await fetch("/api/notifications", { cache: "no-store" });
        if (!response.ok) return;
        const { items } = await response.json();
        if (!Array.isArray(items) || !items.length) return;
        const seen = localStorage.getItem(SEEN_KEY);
        const newest = items[0].createdAt as string;
        localStorage.setItem(SEEN_KEY, newest);
        if (!seen || stopped || !document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
        const fresh = items.filter((item: any) => !item.readAt && new Date(item.createdAt) > new Date(seen)).slice(0, 3);
        const registration = await navigator.serviceWorker.ready;
        for (const item of fresh) {
          const p = (item.payload || {}) as Record<string, unknown>;
          await registration.showNotification(String(p.title || String(item.kind).replaceAll("_", " ")), { body: String(p.message || p.brief || ""), icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: `lyfe-${item.kind}`, data: { url: "/today" } });
        }
      } catch { /* offline or not ready: try again next tick */ }
    };
    const timer = window.setInterval(tick, 45000);
    void tick();
    return () => { stopped = true; window.clearInterval(timer); };
  }, []);
  return null;
}

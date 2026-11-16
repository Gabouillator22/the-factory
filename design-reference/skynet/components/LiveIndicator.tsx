"use client";

import { useEffect, useState } from "react";

export function LiveIndicator({ isRefreshing, lastUpdated }: { isRefreshing: boolean; lastUpdated: Date | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = lastUpdated ? Math.floor((Date.now() - lastUpdated.getTime()) / 1000) : null;
  const age = seconds === null ? "connexion…" : seconds < 10 ? "à l’instant" : seconds < 60 ? `il y a ${seconds}s` : `il y a ${Math.floor(seconds / 60)}min`;
  return <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.08em] text-white/50"><span className={`h-2 w-2 rounded-full ${isRefreshing ? "bg-accent pulse" : "bg-green-500"}`} />{isRefreshing ? "Mise à jour…" : `Données live · ${age}`}</div>;
}

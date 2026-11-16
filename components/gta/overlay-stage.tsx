"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { play } from "../../lib/gta/sound";
import { useGtaOverlayStore } from "../../lib/gta/overlay-store";

const tone: Record<string, string> = { mission_failed: "gta-title gta-danger", mission_passed: "gta-title gta-success" };

export function OverlayStage() {
  const { current, dismiss } = useGtaOverlayStore();
  const [settings, setSettings] = useState(true);
  const [count, setCount] = useState(0);
  const timer = useRef<number>();

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((data) => setSettings(data.gta_overlays !== false)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!current || !settings) return;
    const duration = current.scene === "mission_passed" ? 2600 : current.scene === "mission_start" ? 2100 : 2000;
    if (current.scene === "mission_passed") {
      const started = performance.now();
      const frame = (now: number) => {
        setCount(Math.min(current.xp || 0, Math.round(((now - started) / 800) * (current.xp || 0))));
        if (now - started < 800) timer.current = requestAnimationFrame(frame);
      };
      timer.current = requestAnimationFrame(frame);
      play("mission_passed");
    } else if (current.scene === "mission_failed") play("mission_failed");
    return () => { if (timer.current) cancelAnimationFrame(timer.current); };
  }, [current, settings]);
  useEffect(() => {
    if (!current || !settings) return;
    const timeout = window.setTimeout(dismiss, current.scene === "mission_passed" ? 2600 : current.scene === "mission_start" ? 2100 : 2000);
    const key = (event: KeyboardEvent) => event.key === "Escape" && dismiss();
    window.addEventListener("keydown", key);
    return () => { window.clearTimeout(timeout); window.removeEventListener("keydown", key); };
  }, [current, settings, dismiss]);
  if (!current || !settings) return null;
  const isPassed = current.scene === "mission_passed";
  const isFailed = current.scene === "mission_failed";
  return <div className="gta-overlay" role="dialog" aria-live="assertive" onClick={dismiss} style={current.backgroundUrl ? { backgroundImage: `linear-gradient(rgba(0,0,0,.7),rgba(0,0,0,.88)),url(${current.backgroundUrl})` } : undefined}>
    <button className="gta-overlay-close" onClick={dismiss} aria-label="Close overlay"><X size={18} /></button>
    <div className="gta-overlay-inner">
      {current.portraitUrl && <img className="gta-portrait" src={current.portraitUrl} alt="" />}
      <p className="gta-kicker">{current.kicker || (isPassed && !current.verified ? "Partial proof — reduced reward" : isFailed ? "Old Self +1" : "Lifesium")}</p>
      <h2 className={tone[current.scene] || "gta-title"}>{current.title || (isPassed ? "MISSION PASSED" : isFailed ? "MISSION FAILED" : "MISSION START")}</h2>
      {isPassed ? <div className="gta-reward"><strong>+{count} XP</strong><span>+{current.points || 0} points</span></div> : current.subtitle && <p className="gta-subtitle">{current.subtitle}</p>}
    </div>
  </div>;
}

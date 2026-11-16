"use client";
import { useEffect, useState } from "react";

type Scene = "dawn" | "day" | "golden" | "night";
const LABELS: Record<Scene, string> = { dawn: "First light", day: "Phuket", golden: "Golden hour", night: "After dark" };
const STARS = Array.from({ length: 18 }, (_, i) => ({ left: (i * 53 + 11) % 97, top: (i * 29 + 7) % 46, delay: (i % 6) * 0.7 }));

export function SceneBackdrop({ scene: forced }: { scene?: Scene }) {
  const [scene, setScene] = useState<Scene>(forced || "day");
  useEffect(() => {
    if (forced) { setScene(forced); return; }
    const compute = () => {
      const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: process.env.NEXT_PUBLIC_LIFESIUM_TZ || "Asia/Bangkok", hour: "2-digit", hour12: false }).format(new Date()));
      setScene(hour < 7 ? "dawn" : hour < 16 ? "day" : hour < 19 ? "golden" : "night");
    };
    compute();
    const timer = window.setInterval(compute, 60000);
    return () => window.clearInterval(timer);
  }, [forced]);
  return <div className={`lifesium-scene-backdrop lyfe-scene scene-${scene}`} aria-hidden="true">
    <i className="sb-cloud c1" /><i className="sb-cloud c2" /><i className="sb-cloud c3" />
    {scene === "night" && STARS.map((star, index) => <i key={index} className="sb-star" style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}s` }} />)}
    <svg viewBox="0 0 1440 240" preserveAspectRatio="xMidYMid slice">
      <path d="M0 210Q170 190 310 210T640 205T980 212T1440 200V240H0Z" />
      <path d="M1040 240q40-50 55-105 8-33 9-85 18 53 13 91 31-49 74-62-36 40-61 90 39-37 90-42-43 26-79 61 40-14 82-10-65 17-112 62z" />
    </svg>
    <svg className="sb-waves" viewBox="0 0 1440 40" preserveAspectRatio="none"><path d="M0 20Q90 4 180 20T360 20T540 20T720 20T900 20T1080 20T1260 20T1440 20V40H0Z" /></svg>
    <span>{LABELS[scene]}</span>
  </div>;
}

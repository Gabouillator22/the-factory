"use client";
import { useEffect, useState } from "react";

type Scene = "dawn" | "day" | "golden" | "night";
export function SceneBackdrop({ scene: forced }: { scene?: Scene }) {
  const [scene, setScene] = useState<Scene>(forced || "day");
  useEffect(() => {
    if (forced) { setScene(forced); return; }
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: process.env.NEXT_PUBLIC_LIFESIUM_TZ || "Asia/Bangkok", hour: "2-digit", hour12: false }).format(new Date()));
    setScene(hour < 7 ? "dawn" : hour < 16 ? "day" : hour < 19 ? "golden" : "night");
  }, [forced]);
  return <div className={`lifesium-scene-backdrop scene-${scene}`} aria-hidden="true"><svg viewBox="0 0 1440 240" preserveAspectRatio="xMidYMid slice"><path d="M0 210Q170 190 310 210T640 205T980 212T1440 200V240H0Z"/><path d="M1040 240q40-50 55-105 8-33 9-85 18 53 13 91 31-49 74-62-36 40-61 90 39-37 90-42-43 26-79 61 40-14 82-10-65 17-112 62z"/></svg><span>{scene === "golden" ? "Golden hour" : scene === "night" ? "Night shift" : scene === "dawn" ? "First light" : "Phuket"}</span></div>;
}

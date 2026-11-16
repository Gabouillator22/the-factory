"use client";
import { useEffect, useRef, useState } from "react";

/** Animated number. Eases from the previous value, respects reduced motion. */
export function CountUp({ value, duration = 900, format }: { value: number; duration?: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const previous = useRef(0);
  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(target); previous.current = target; return; }
    const from = previous.current, start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3);
      setShown(from + (target - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step); else previous.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  const n = Math.round(shown);
  return <span className="lyfe-num">{format ? format(n) : n.toLocaleString("en-US")}</span>;
}

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useState } from "react";

/** Pixel-shimmer overlay for the specific field currently being generated. */
export default function AiCharging({ active, label = "AI is working", className = "", children }: {
  active: boolean; label?: string; className?: string; children: ReactNode;
}) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) { setProgress(0); return; }
    const startedAt = Date.now();
    setProgress(4);
    const timer = window.setInterval(() => {
      const elapsedSeconds = (Date.now() - startedAt) / 1000;
      // The generation APIs do not expose progress. This is an honest visual estimate
      // that advances quickly at first, then eases toward 95% until the request completes.
      setProgress(Math.min(95, Math.floor(4 + 91 * (1 - Math.exp(-elapsedSeconds / 9)))));
    }, 180);
    return () => window.clearInterval(timer);
  }, [active]);

  const progressStyle = { "--charge-progress": `${progress}%` } as CSSProperties;

  return <div className={`ai-charge-field${active ? " is-charging" : ""}${className ? ` ${className}` : ""}`} aria-busy={active}>
    {children}{active && <>
      <span className="ai-charge-pixels" style={progressStyle} aria-hidden="true" />
      <span className="ai-charge-status" role="status" aria-label={`${label}; approximate visual progress ${progress}%`} title="Approximate visual progress; the AI service does not report a percentage.">{progress}%</span>
    </>}
  </div>;
}

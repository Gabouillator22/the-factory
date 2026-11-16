import { useId, type CSSProperties } from "react";

/** L.Y.F.E wordmark: Anton, gradient fill, dots that pulse one after the other. */
export function Wordmark({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const gradientId = `lyfe-mark-${useId().replace(/:/g, "")}`;
  return <span className={`lyfe-brand ${compact ? "is-compact" : ""} ${className}`} role="img" aria-label="L.Y.F.E — Leverage Your Full Existence">
    <svg className="lyfe-app-mark" viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id={gradientId} x1="8" y1="39" x2="39" y2="8" gradientUnits="userSpaceOnUse"><stop stopColor="#ff4fa3"/><stop offset=".52" stopColor="#ff8a3d"/><stop offset="1" stopColor="#b36bff"/></linearGradient></defs>
      <rect x="1" y="1" width="46" height="46" rx="14" fill="#0b0b10" stroke="white" strokeOpacity=".12"/>
      <path d="M24 7.5 39 37H9L24 7.5Z" fill="none" stroke={`url(#${gradientId})`} strokeWidth="2" strokeLinejoin="round"/>
      <path d="M24 16v14m0 0 6-6m-6 6-6-6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="24" cy="34.5" r="2" fill="#35d6e0"/>
    </svg>
    <span className={`lyfe-wordmark ${compact ? "is-compact" : ""}`} aria-hidden="true">
    <span className="lyfe-letters">
      {["L", "Y", "F", "E"].map((letter, index) => <span className="lyfe-char" key={letter}>{letter}{index < 3 && <i className="lyfe-dot" style={{ "--d": index } as CSSProperties} />}</span>)}
    </span>
    </span>
  </span>;
}

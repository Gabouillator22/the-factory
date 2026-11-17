import { useId, type CSSProperties } from "react";

/** L.Y.F.E wordmark: compact monochrome mark for the board and installed app. */
export function Wordmark({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const markId = `lyfe-mark-${useId().replace(/:/g, "")}`;
  return <span className={`lyfe-brand ${compact ? "is-compact" : ""} ${className}`} role="img" aria-label="L.Y.F.E — Leverage Your Full Existence">
    <svg className="lyfe-app-mark" viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id={markId} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#a9a9ad"/></linearGradient></defs>
      <rect x="1" y="1" width="46" height="46" rx="11" fill="#000" stroke="url(#${markId})" strokeWidth="1.5"/>
      <text x="24" y="27" fill="#fff" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="8.5" fontWeight="700" letterSpacing=".35">L·Y·F·E</text>
      <path d="M10 34h28" stroke="#fff" strokeWidth="1.25" strokeLinecap="round"/>
    </svg>
    <span className={`lyfe-wordmark ${compact ? "is-compact" : ""}`} aria-hidden="true">
    <span className="lyfe-letters">
      {["L", "Y", "F", "E"].map((letter, index) => <span className="lyfe-char" key={letter}>{letter}{index < 3 && <i className="lyfe-dot" style={{ "--d": index } as CSSProperties} />}</span>)}
    </span>
    </span>
  </span>;
}

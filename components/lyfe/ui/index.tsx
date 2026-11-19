"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { gsap, registerLyfeMotion } from "../../../lib/client/gsap";

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`lyfe-card ${className}`}>{children}</section>;
}
export function ListRow({
  children,
  trailing,
  onClick,
}: {
  children: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="lyfe-list-row" onClick={onClick}>
      {children}
      {trailing && <span>{trailing}</span>}
    </Tag>
  );
}
export function CheckRow({
  title,
  subtitle,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`lyfe-check-row${checked ? " is-checked" : ""}`}
      aria-pressed={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="lyfe-check-circle" aria-hidden="true">
        {checked && <Check size={17} />}
      </span>
      <span className="lyfe-check-copy">
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </button>
  );
}
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const start = useRef(0);
  const sheetRef = useRef<HTMLElement>(null);
  useEffect(() => {
    registerLyfeMotion();
    if (!open || !sheetRef.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      sheetRef.current,
      { y: 24, autoAlpha: 0.8 },
      { y: 0, autoAlpha: 1, duration: 0.25, ease: "lyfe.out", clearProps: "transform,opacity,visibility" },
    );
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="lyfe-sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="lyfe-sheet"
        onTouchStart={(e) => {
          start.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].clientY - start.current > 90) onClose();
        }}
      >
        <div className="lyfe-sheet-grabber" />
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <div className="lyfe-sheet-content">{children}</div>
      </section>
    </div>
  );
}
export function Ring({
  value,
  max = 100,
  size = 88,
  color = "var(--red)",
  label,
}: {
  value: number;
  max?: number;
  size?: number;
  color?: string;
  label?: string;
}) {
  const ratio = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  const radius = 40;
  const c = 2 * Math.PI * radius;
  return (
    <div
      className="lyfe-ring"
      aria-label={`${label ? `${label}: ` : ""}${Math.round(ratio * 100)}%`}
      role="img"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="lyfe-ring-track" cx="50" cy="50" r={radius} />
        <circle
          className="lyfe-ring-progress"
          cx="50"
          cy="50"
          r={radius}
          stroke={color}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
        />
      </svg>
      <span>{Math.round(ratio * 100)}%</span>
    </div>
  );
}
export function RingStack({
  rings,
}: {
  rings: { label: string; value: number; max?: number; color: string }[];
}) {
  return (
    <div className="lyfe-ring-stack">
      {rings.map((ring) => (
        <div key={ring.label}>
          <Ring {...ring} />
          <span>{ring.label}</span>
        </div>
      ))}
    </div>
  );
}
export function Counter({ value, label }: { value: number; label?: string }) {
  return (
    <span className="lyfe-number" aria-label={label}>
      {new Intl.NumberFormat("en-US").format(value)}
    </span>
  );
}
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const adjust = (n: number) => onChange(Math.max(min, Math.min(max, value + n * step)));
  const start = (n: number) => {
    adjust(n);
    timer.current = setInterval(() => adjust(n), 130);
  };
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  return (
    <div className="lyfe-stepper">
      <button
        type="button"
        aria-label="Decrease"
        onClick={() => adjust(-1)}
        onPointerDown={() => start(-1)}
        onPointerUp={stop}
        onPointerLeave={stop}
      >
        <Minus size={17} />
      </button>
      <output>{value}</output>
      <button
        type="button"
        aria-label="Increase"
        onClick={() => adjust(1)}
        onPointerDown={() => start(1)}
        onPointerUp={stop}
        onPointerLeave={stop}
      >
        <Plus size={17} />
      </button>
    </div>
  );
}
export function Chip({
  children,
  selected,
  onClick,
}: {
  children: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`lyfe-chip${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function ChipGroup({
  values,
  value,
  onChange,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="lyfe-chip-group">
      {values.map((v) => (
        <Chip key={v} selected={v === value} onClick={() => onChange(v)}>
          {v}
        </Chip>
      ))}
    </div>
  );
}
export function Segmented({
  values,
  value,
  onChange,
  label,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="lyfe-segmented" role="group" aria-label={label}>
      {values.map((v) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Scale10({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="lyfe-scale">
      <legend>Intensity · {value || "Choose 1–10"}</legend>
      <div>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            type="button"
            key={n}
            aria-label={`Intensity ${n}`}
            aria-pressed={value === n}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export function Timer({
  startedAt,
  running = true,
}: {
  startedAt: string | number | Date;
  running?: boolean;
}) {
  const [, update] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => update((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  return (
    <time className="lyfe-number">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </time>
  );
}
export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      className="lyfe-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}
export function Toast({
  message,
  onUndo,
  onDismiss,
}: {
  message: string;
  onUndo?: () => void;
  onDismiss: () => void;
}) {
  return (
    <div role="status" className="lyfe-toast">
      <span>{message}</span>
      {onUndo && (
        <button type="button" onClick={onUndo}>
          Undo
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={onDismiss}>
        <X size={17} />
      </button>
    </div>
  );
}
export function Celebration({
  title,
  detail,
  onClose,
}: {
  title: string;
  detail?: string;
  onClose: () => void;
}) {
  return (
    <div className="lyfe-celebration" role="dialog" aria-modal="true" aria-label={title}>
      <div>
        <p>MISSION COMPLETE</p>
        <h2>{title}</h2>
        {detail && <span>{detail}</span>}
        <button type="button" className="lyfe-button lyfe-button-primary" onClick={onClose}>
          Continue
        </button>
      </div>
    </div>
  );
}
export function EmptyState({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="lyfe-empty">
      <strong>{title}</strong>
      <span>{detail}</span>
      {action}
    </div>
  );
}
export function Skeleton({ height = 56 }: { height?: number }) {
  return <div className="lyfe-skeleton" aria-hidden="true" style={{ height }} />;
}
export function HoldButton({
  children,
  onConfirm,
  label,
}: {
  children: React.ReactNode;
  onConfirm: () => void;
  label: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const begin = () => {
    if (timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, 800);
  };
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      aria-label={label}
      className={`lyfe-hold-button${holding ? " is-holding" : ""}`}
      onPointerDown={begin}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          begin();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") cancel();
      }}
    >
      <span>{children}</span>
    </button>
  );
}
export function PhotoThumb({ src, alt, size = 44 }: { src?: string | null; alt: string; size?: number }) {
  return src ? (
    <img className="lyfe-photo-thumb" src={src} alt={alt} width={size} height={size} />
  ) : (
    <span className="lyfe-photo-thumb lyfe-photo-empty" role="img" aria-label={alt}>
      ▧
    </span>
  );
}
export function IconTile({
  children,
  label,
  color = "var(--blue)",
}: {
  children: React.ReactNode;
  label: string;
  color?: string;
}) {
  return (
    <span
      className="lyfe-icon-tile"
      aria-label={label}
      style={{ "--tile-color": color } as React.CSSProperties}
    >
      {children}
    </span>
  );
}

"use client";

export type CalendarItem = { id: string; kind: string; title: string; start: string; end?: string | null; source?: string; clientName?: string | null; editable?: boolean; googleEventId?: string };
const zone = "Asia/Bangkok";
const keyOf = (date: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
const shortDay = (date: Date) => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: zone }).format(date);

export function CalendarView({ start, days, items, mode = "strip", onSelect }: { start: Date; days: number; items: CalendarItem[]; mode?: "strip" | "week" | "month"; onSelect?: (item: CalendarItem) => void }) {
  const dates = Array.from({ length: days }, (_, index) => new Date(start.getTime() + index * 86_400_000));
  const byDay = new Map<string, CalendarItem[]>();
  for (const item of items) { const key = keyOf(item.start); byDay.set(key, [...(byDay.get(key) || []), item]); }
  return <div className={`calendar-view calendar-${mode}`} role="grid" aria-label={`${mode} calendar`}>
    {dates.map((date) => { const day = keyOf(date); const today = day === keyOf(new Date()); return <div className={`calendar-day ${today ? "is-today" : ""}`} role="gridcell" key={day}><div className="calendar-day-head"><small>{shortDay(date)}</small><strong>{new Intl.DateTimeFormat("en-US", { timeZone: zone, day: "numeric" }).format(date)}</strong></div><div className="calendar-day-items">{(byDay.get(day) || []).slice(0, mode === "month" ? 3 : 6).map((item) => item.editable ? <button type="button" className="calendar-event" data-kind={item.kind} key={item.id} title={`${item.title} — edit`} onClick={() => onSelect?.(item)}><span>{item.title}</span>{mode !== "month" && <small>{new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(item.start))}</small>}</button> : <div className="calendar-event" data-kind={item.kind} key={item.id} title={item.title}><span>{item.title}</span>{mode !== "month" && <small>{new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(item.start))}</small>}</div>)}{(byDay.get(day) || []).length > (mode === "month" ? 3 : 6) && <small className="muted">+{(byDay.get(day) || []).length - (mode === "month" ? 3 : 6)} more</small>}</div></div>; })}
  </div>;
}

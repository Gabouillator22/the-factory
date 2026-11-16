"use client";
import { useState } from "react";
import useSWR from "swr";
import { FactoryShell } from "../../components/factory-shell";
import { CalendarView, type CalendarItem } from "../../components/calendar-view";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const msDay = 86_400_000;
const timeZone = "Asia/Bangkok";
function parts(date: Date) { const fields = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date); return { year: Number(fields.find((part) => part.type === "year")?.value), month: Number(fields.find((part) => part.type === "month")?.value), day: Number(fields.find((part) => part.type === "day")?.value) }; }
function midnight(year: number, month: number, day: number) { return new Date(Date.UTC(year, month - 1, day) - 7 * 60 * 60 * 1000); }
function period(anchor: Date, view: "month" | "week") { const { year, month, day } = parts(anchor); const first = view === "month" ? midnight(year, month, 1) : midnight(year, month, day); const weekday = new Date(Date.UTC(year, month - 1, view === "month" ? 1 : day)).getUTCDay(); const offset = (weekday + 6) % 7; const start = new Date(first.getTime() - offset * msDay); const count = view === "week" ? 7 : Math.ceil((offset + new Date(Date.UTC(year, month, 0)).getUTCDate()) / 7) * 7; return { start, count, end: new Date(start.getTime() + count * msDay) }; }
const defaultDateTime = () => new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");

export default function Page() {
  const [view, setView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(new Date());
  const [open, setOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarItem | null>(null);
  const [title, setTitle] = useState("");
  const [startValue, setStartValue] = useState(defaultDateTime);
  const [duration, setDuration] = useState(60);
  const [clientId, setClientId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [message, setMessage] = useState("");
  const range = period(anchor, view);
  const { data, mutate } = useSWR(`/api/business/calendar?from=${encodeURIComponent(range.start.toISOString())}&to=${encodeURIComponent(range.end.toISOString())}`, fetcher);
  const { data: clients } = useSWR("/api/business?entity=clients", fetcher);
  const { data: tasks } = useSWR("/api/business?entity=tasks", fetcher);
  const { data: google } = useSWR("/api/integrations/google-calendar", fetcher, { refreshInterval: 60000 });
  const label = new Intl.DateTimeFormat("en-US", { timeZone, month: "long", year: "numeric", ...(view === "week" ? { day: "numeric" } : {}) }).format(anchor);
  function move(direction: number) { if (view === "week") setAnchor(new Date(anchor.getTime() + direction * 7 * msDay)); else { const current = parts(anchor); setAnchor(new Date(Date.UTC(current.year, current.month - 1 + direction, 15) - 7 * 60 * 60 * 1000)); } }
  async function create(event: React.FormEvent) {
    event.preventDefault(); setMessage("");
    if (!title.trim() || !startValue) return;
    const start = new Date(`${startValue}+07:00`);
    const end = new Date(start.getTime() + duration * 60_000);
    const body = { title: title.trim(), start: start.toISOString(), end: end.toISOString(), clientId: clientId || null, taskId: taskId || null };
    const response = selectedEvent
      ? selectedEvent.id.startsWith("google:")
        ? await fetch(`/api/integrations/google-calendar/events/${encodeURIComponent(selectedEvent.googleEventId || selectedEvent.id.slice(7))}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/business/calendar/${encodeURIComponent(selectedEvent.id.replace(/^event:/, ""))}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      : await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ entity: "event", ...body }) });
    if (!response.ok) { setMessage("Event could not be created. Check the date and links."); return; }
    setOpen(false); setSelectedEvent(null); setTitle(""); setClientId(""); setTaskId(""); mutate();
  }
  function editEvent(event: CalendarItem) {
    setSelectedEvent(event); setTitle(event.title); setStartValue(new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(event.start)).replace(" ", "T"));
    setDuration(Math.max(30, Math.round(((event.end ? new Date(event.end).getTime() : new Date(event.start).getTime() + 3600000) - new Date(event.start).getTime()) / 60000))); setMessage(""); setOpen(true);
  }
  return <FactoryShell><div className="agenda-page"><div className="page-head"><div><p className="eyebrow">Business OS · Life</p><h1>Calendar</h1><p className="muted">Events, deadlines, missions and proof in one view.</p><span className={`calendar-connection-pill ${google?.connected ? "is-connected" : ""}`}>{google?.connected ? "Google Calendar connected · tap an event to edit" : "Local calendar · connect Google in Settings to sync events"}</span></div><button className="button primary" onClick={() => { setSelectedEvent(null); setTitle(""); setStartValue(defaultDateTime()); setMessage(""); setOpen(true); }}>Add event</button></div>
    <div className="glass agenda-board"><div className="agenda-toolbar"><div className="agenda-navigation"><button className="button button-sm" aria-label="Previous period" onClick={() => move(-1)}>‹</button><h2>{label}</h2><button className="button button-sm" aria-label="Next period" onClick={() => move(1)}>›</button><button className="button button-sm" onClick={() => setAnchor(new Date())}>Today</button></div><div className="agenda-views"><button className={`button button-sm ${view === "month" ? "primary" : ""}`} onClick={() => setView("month")}>Month</button><button className={`button button-sm ${view === "week" ? "primary" : ""}`} onClick={() => setView("week")}>Week</button></div></div>
      <CalendarView start={range.start} days={range.count} items={Array.isArray(data) ? data as CalendarItem[] : []} mode={view} onSelect={editEvent} />
    </div>
    {open && <div className="agenda-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><form className="glass agenda-modal" role="dialog" aria-modal="true" aria-label={selectedEvent ? "Edit event" : "Add event"} onSubmit={create}><div className="section-head"><h2>{selectedEvent ? "Edit event" : "Add event"}</h2><button className="button button-sm" type="button" onClick={() => setOpen(false)} aria-label="Close">×</button></div><label className="label">Title<input className="field" required value={title} onChange={(event) => setTitle(event.target.value)} autoFocus /></label><label className="label">Start<input className="date-control" type="datetime-local" required value={startValue} onChange={(event) => setStartValue(event.target.value)} /></label><label className="label">Duration<select className="field" value={duration} onChange={(event) => setDuration(Number(event.target.value))}><option value={30}>30 minutes</option><option value={60}>1 hour</option><option value={90}>90 minutes</option><option value={120}>2 hours</option></select></label>{!selectedEvent && <><label className="label">Client<select className="field" value={clientId} onChange={(event) => setClientId(event.target.value)}><option value="">No client</option>{(Array.isArray(clients) ? clients : []).map((client: any) => <option value={client.id} key={client.id}>{client.name}</option>)}</select></label><label className="label">Task<select className="field" value={taskId} onChange={(event) => setTaskId(event.target.value)}><option value="">No task</option>{(Array.isArray(tasks) ? tasks : []).slice(0, 100).map((task: any) => <option value={task.id} key={task.id}>{task.title}</option>)}</select></label></>}{message && <p className="error" role="alert">{message}</p>}<button className="button primary" type="submit">{selectedEvent ? "Save event" : google?.connected ? "Add to Google Calendar" : "Create event"}</button></form></div>}
  </div></FactoryShell>;
}

"use client";
import { PushToggle } from "./push-toggle";
import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "./ui";

type Location = { lat: string; lng: string; label: string };
const blankPlace: Location = { lat: "", lng: "", label: "" };

export default function SettingsPanel() {
  const [name, setName] = useState("THE FACTORY");
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarOAuthConfigured, setCalendarOAuthConfigured] = useState(false);
  const [calendarIcsAvailable, setCalendarIcsAvailable] = useState(false);
  const [calendars, setCalendars] = useState<{ id: string; summary: string; primary: boolean }[]>([]);
  const [selectedCalendar, setSelectedCalendar] = useState("primary");
  const [calendarMessage, setCalendarMessage] = useState("");
  const [mapsConnected, setMapsConnected] = useState(false);
  const [saved, setSaved] = useState(false);
  const [home, setHome] = useState<Location>({ lat: "7.8804", lng: "98.3923", label: "Phuket" });
  const [place, setPlace] = useState<Location>(blankPlace);
  const [placeSaved, setPlaceSaved] = useState(false);
  const [xHandles, setXHandles] = useState("");
  const [xSaved, setXSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((response) => response.json()).then((data) => {
      setName(data.productName || "THE FACTORY");
      setCalendarConnected(Boolean(data.googleCalendarConnected));
      setCalendarOAuthConfigured(Boolean(data.googleCalendarOAuthConfigured));
      setCalendarIcsAvailable(Boolean(data.googleCalendarIcsAvailable));
      setMapsConnected(Boolean(data.googleMapsConnected));
      setXHandles(Array.isArray(data.xAccounts) ? data.xAccounts.join(", ") : "");
      if (data.homeLocation) setHome({ lat: String(data.homeLocation.lat), lng: String(data.homeLocation.lng), label: data.homeLocation.label || "Home" });
    }).catch(() => {});
    fetch("/api/integrations/google-calendar").then((response) => response.json()).then((data) => { if (data.connected) { setCalendarConnected(true); setCalendars(data.calendars || []); setSelectedCalendar(data.selectedCalendarId || "primary"); } }).catch(() => {});
  }, []);

  async function saveLocation(kind: "homeLocation" | "savedPlace") {
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ [kind]: kind === "homeLocation" ? home : place }) });
    if (!response.ok) return;
    setPlaceSaved(true);
    window.setTimeout(() => setPlaceSaved(false), 1800);
    if (kind === "savedPlace") setPlace(blankPlace);
  }

  async function save() {
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ productName: name }) });
    if (response.ok) { setSaved(true); window.setTimeout(() => setSaved(false), 1800); }
  }

  async function saveXHandles() {
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ xAccounts: xHandles.split(/[\s,]+/).map((handle) => handle.replace(/^@/, "")).filter(Boolean).slice(0, 8) }) });
    if (response.ok) { const data = await response.json(); setXHandles(data.value.join(", ")); setXSaved(true); window.setTimeout(() => setXSaved(false), 1800); }
  }

  async function chooseCalendar(calendarId: string) {
    const response = await fetch("/api/integrations/google-calendar", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ calendarId }) });
    const result = await response.json();
    setCalendarMessage(response.ok ? "Calendar selected." : result.error || "Could not select calendar.");
    if (response.ok) setSelectedCalendar(calendarId);
  }
  async function disconnectCalendar() {
    const response = await fetch("/api/integrations/google-calendar", { method: "DELETE" });
    if (response.ok) { setCalendarConnected(false); setCalendars([]); setCalendarMessage("Google Calendar disconnected."); }
  }

  return <>
    <div className="page-head"><div><p className="eyebrow">System</p><h1>Settings</h1></div></div>
    <PushToggle />
    <div className="cards-grid">
      <GlassCard><p className="eyebrow">Brand</p><h2>Personalization</h2><label>Product name<input value={name} onChange={(event) => setName(event.target.value)} /></label><p className="muted">Black and white foundations, with purple data and Vice City accents.</p><button className="button primary" onClick={save}>{saved ? "Saved" : "Save changes"}</button></GlassCard>
      <GlassCard><p className="eyebrow">Calendar</p><h2>Google Calendar</h2><p className="muted">{calendarConnected ? "Connected with permission to read and edit events." : calendarIcsAvailable ? "A read-only ICS feed is configured. Connect Google below to create and edit events." : "Connect your Google account to see the calendar and manage events from Lifesium."}</p>{calendarConnected ? <><label className="label">Writable calendar<select className="field" value={selectedCalendar} onChange={(event) => void chooseCalendar(event.target.value)}>{calendars.map((calendar) => <option key={calendar.id} value={calendar.id}>{calendar.summary}{calendar.primary ? " · Primary" : ""}</option>)}</select></label><button className="button" type="button" onClick={() => void disconnectCalendar()}>Disconnect Google Calendar</button></> : <><Link className="button primary" href="/api/integrations/google-calendar/connect">Connect Google Calendar</Link>{!calendarOAuthConfigured && <p className="muted">One-time setup: add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALENDAR_REDIRECT_URI to the app environment. Redirect URI: <code>/api/integrations/google-calendar/callback</code>.</p>}</>}{calendarMessage && <p className="muted" role="status">{calendarMessage}</p>}<Link className="text-link" href="/agenda">Open calendar →</Link></GlassCard>
    </div>
    <GlassCard><p className="eyebrow">Cast</p><h2>Your portrait</h2><p className="muted">Add your photo for a personalized character portrait.</p><Link className="text-link" href="/settings/cast">Open portrait settings →</Link></GlassCard>
    <GlassCard>
      <p className="eyebrow">City · Game</p><h2>Phuket map &amp; radio</h2>
      <p className="muted">{mapsConnected ? "Google Maps is connected. The map offers a mission view and a Google Maps view with L.Y.F.E mission overlays." : "Google Maps is not connected. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to .env.local and your deployment environment, enable Maps JavaScript API, then restart or redeploy. Until then the mission map uses OpenFreeMap."} Set your home point, save places and add Spotify playlists to your Lifesium radio.</p>
      <div className="settings-location-fields">
        <label>Home label<input value={home.label} onChange={(event) => setHome({ ...home, label: event.target.value })} /></label>
        <label>Latitude<input type="number" step="any" value={home.lat} onChange={(event) => setHome({ ...home, lat: event.target.value })} /></label>
        <label>Longitude<input type="number" step="any" value={home.lng} onChange={(event) => setHome({ ...home, lng: event.target.value })} /></label>
      </div>
      <button className="button primary" onClick={() => void saveLocation("homeLocation")}>{placeSaved ? "Saved" : "Save home"}</button>
      <h3>Saved place</h3>
      <div className="settings-location-fields">
        <label>Label<input placeholder="Gym, park, café..." value={place.label} onChange={(event) => setPlace({ ...place, label: event.target.value })} /></label>
        <label>Latitude<input type="number" step="any" value={place.lat} onChange={(event) => setPlace({ ...place, lat: event.target.value })} /></label>
        <label>Longitude<input type="number" step="any" value={place.lng} onChange={(event) => setPlace({ ...place, lng: event.target.value })} /></label>
      </div>
      <button className="button" onClick={() => void saveLocation("savedPlace")}>Add place</button>
      <div style={{ marginTop: 16 }}><Link className="text-link" href="/today">Open the live board to tune the radio →</Link></div>
    </GlassCard>
    <GlassCard><p className="eyebrow">Integrations</p><h2>Connected services</h2><Link className="text-link" href="/settings/integrations">Manage Instagram integration →</Link></GlassCard>
    <GlassCard><p className="eyebrow">Game · Intel</p><h2>X timelines</h2><p className="muted">Add up to eight public usernames. Lifesium embeds their public timelines and never posts for you.</p><label>Handles, separated by commas<input value={xHandles} onChange={(event) => setXHandles(event.target.value)} placeholder="OpenAI, GoogleDeepMind, HuggingFace" /></label><button className="button primary" onClick={() => void saveXHandles()}>{xSaved ? "Saved" : "Save X timelines"}</button></GlassCard>
    <GlassCard><p className="eyebrow">Production</p><h2>Production goals</h2><Link className="text-link" href="/settings/production-goals">Set weekly content targets →</Link></GlassCard>
  </>;
}

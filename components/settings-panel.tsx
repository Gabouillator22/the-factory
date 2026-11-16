"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "./ui";

export default function SettingsPanel() {
  const [name, setName] = useState("THE FACTORY");
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { fetch("/api/settings").then((r) => r.json()).then((data) => { setName(data.productName || "THE FACTORY"); setCalendarConnected(Boolean(data.googleCalendarConnected)); }).catch(() => {}); }, []);
  async function save() {
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ productName: name }) });
    if (response.ok) { setSaved(true); setTimeout(() => setSaved(false), 1800); }
  }
  return <>
    <div className="page-head"><div><p className="eyebrow">System</p><h1>Settings</h1></div></div>
    <div className="cards-grid">
      <GlassCard><p className="eyebrow">Brand</p><h2>Personalization</h2><label>Product name<input value={name} onChange={(event) => setName(event.target.value)} /></label><p className="muted">Skynet black and ice blue are the fixed interface palette.</p><button className="button primary" onClick={save}>{saved ? "Saved" : "Save changes"}</button></GlassCard>
      <GlassCard><p className="eyebrow">Calendar</p><h2>Google Calendar</h2><p className="muted">{calendarConnected ? "Read-only calendar feed connected." : "Google Calendar not connected. Add a private ICS feed in your server environment to sync events."}</p><Link className="text-link" href="/agenda">Open calendar →</Link></GlassCard>
    </div>
    <GlassCard><p className="eyebrow">Cast</p><h2>Your portrait</h2><p className="muted">Add your photo for a personalized character portrait.</p><Link className="text-link" href="/settings/cast">Open portrait settings →</Link></GlassCard>
    <GlassCard><p className="eyebrow">Integrations</p><h2>Connected services</h2><Link className="text-link" href="/settings/integrations">Manage Instagram integration →</Link></GlassCard>
    <GlassCard><p className="eyebrow">Production</p><h2>Production goals</h2><Link className="text-link" href="/settings/production-goals">Set weekly content targets →</Link></GlassCard>
  </>;
}

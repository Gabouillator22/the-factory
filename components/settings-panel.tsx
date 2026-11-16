"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "./ui";

export default function SettingsPanel() {
  const [name, setName] = useState("THE FACTORY");
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [saved, setSaved] = useState(false);
  const [home, setHome] = useState({ lat: "13.7563", lng: "100.5018", label: "Bangkok" });
  const [place, setPlace] = useState({ lat: "", lng: "", label: "" });
  const [placeSaved, setPlaceSaved] = useState(false);
  useEffect(() => { fetch("/api/settings").then((r) => r.json()).then((data) => { setName(data.productName || "THE FACTORY"); setCalendarConnected(Boolean(data.googleCalendarConnected)); if(data.homeLocation)setHome({lat:String(data.homeLocation.lat),lng:String(data.homeLocation.lng),label:data.homeLocation.label||"Home"}); }).catch(() => {}); }, []);
  async function saveLocation(kind: "homeLocation" | "savedPlace") { const response=await fetch("/api/settings",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({[kind]:kind==="homeLocation"?home:place})}); if(response.ok){setPlaceSaved(true);setTimeout(()=>setPlaceSaved(false),1800);if(kind==="savedPlace")setPlace({lat:"",lng:"",label:""});} }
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
    <GlassCard><p className="eyebrow">City</p><h2>Map locations</h2><p className="muted">Coordinates center the map and place saved spots.</p><div className="settings-location-fields"><label>Home label<input value={home.label} onChange={(e)=>setHome({...home,label:e.target.value})}/></label><label>Latitude<input type="number" step="any" value={home.lat} onChange={(e)=>setHome({...home,lat:e.target.value})}/></label><label>Longitude<input type="number" step="any" value={home.lng} onChange={(e)=>setHome({...home,lng:e.target.value})}/></label></div><button className="button primary" onClick={()=>saveLocation("homeLocation")}>{placeSaved?"Saved":"Save home"}</button><h3>Saved place</h3><div className="settings-location-fields"><label>Label<input placeholder="Gym, park, café..." value={place.label} onChange={(e)=>setPlace({...place,label:e.target.value})}/></label><label>Latitude<input type="number" step="any" value={place.lat} onChange={(e)=>setPlace({...place,lat:e.target.value})}/></label><label>Longitude<input type="number" step="any" value={place.lng} onChange={(e)=>setPlace({...place,lng:e.target.value})}/></label></div><button className="button" onClick={()=>saveLocation("savedPlace")}>Add place</button></GlassCard>
    <GlassCard><p className="eyebrow">Integrations</p><h2>Connected services</h2><Link className="text-link" href="/settings/integrations">Manage Instagram integration →</Link></GlassCard>
    <GlassCard><p className="eyebrow">Production</p><h2>Production goals</h2><Link className="text-link" href="/settings/production-goals">Set weekly content targets →</Link></GlassCard>
  </>;
}

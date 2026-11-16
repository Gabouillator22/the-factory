"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { Check, Crosshair, MapPin, Moon, Route, Sun, Target } from "lucide-react";
import { FactoryShell } from "./factory-shell";
import { CastFace } from "./gta/cast-face";

type Blip = { id: string; kind: string; title: string; lat: number; lng: number; href: string | null; brief?: string; giverKey?: string; xpReward?: number; status?: string; imageUrl?: string };
type Data = { center: { lat: number; lng: number; label?: string }; blips: Blip[] };
const fetcher = async () => { const response = await fetch("/api/lifesium/map", { cache: "no-store" }); if (!response.ok) throw new Error("Could not load map locations"); return response.json() as Promise<Data>; };

export function LifesiumMap() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [selected, setSelected] = useState<Blip | null>(null);
  const [night, setNight] = useState(false);
  const [missionsOnly, setMissionsOnly] = useState(false);
  const [enabledKinds, setEnabledKinds] = useState<string[] | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const kinds = useMemo(() => [...new Set((data?.blips || []).map((blip) => blip.kind))], [data]);
  const visibleBlips = (data?.blips || []).filter((blip) => (enabledKinds === null || enabledKinds.includes(blip.kind)) && (!missionsOnly || ["main", "side", "challenge", "mission", "urgent"].includes(blip.kind)) && blip.title.toLowerCase().includes(search.toLowerCase()));
  async function reloadMap() { try { setData(await fetcher()); } catch { setMessage("Map locations could not be loaded."); } }
  useEffect(() => { void reloadMap(); }, []);
  useEffect(() => {
    if (!data || !container.current) return;
    maplibregl.setWorkerUrl("/maplibre-worker.mjs");
    const instance = new maplibregl.Map({ container: container.current, style: `https://tiles.openfreemap.org/styles/${night ? "dark" : "positron"}`, center: [data.center.lng, data.center.lat], zoom: 12, attributionControl: false });
    map.current = instance;
    instance.on("load", () => {
      instance.resize();
      const empty: GeoJSON.FeatureCollection<GeoJSON.Geometry> = { type: "FeatureCollection", features: [] };
      instance.addSource("gta-waypoint", { type: "geojson", data: empty });
      instance.addLayer({ id: "gta-waypoint-line", type: "line", source: "gta-waypoint", paint: { "line-color": getComputedStyle(document.documentElement).getPropertyValue("--g-challenge").trim() || "#b36bff", "line-width": 3, "line-dasharray": [2, 2], "line-opacity": 0.9 } });
    });
    const resize = window.setTimeout(() => instance.resize(), 300);
    instance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    const markers = visibleBlips.map((blip) => {
      const el = document.createElement("button"); el.type = "button"; el.className = `map-blip ${blip.kind}`; el.title = blip.title; el.setAttribute("aria-label", blip.title);
      if (blip.giverKey) { const face = document.createElement("img"); face.alt = ""; face.src = `/cast/${blip.giverKey.replace(/[^a-z0-9_-]/gi, "")}-face.jpg`; face.onerror = () => { face.remove(); el.textContent = "●"; }; el.appendChild(face); }
      else el.textContent = blip.kind === "capture" ? "•" : blip.kind === "place" ? "⌂" : blip.kind === "urgent" ? "!" : blip.kind === "home" ? "H" : "●";
      el.onclick = () => setSelected(blip);
      return new maplibregl.Marker({ element: el }).setLngLat([blip.lng, blip.lat]).addTo(instance);
    });
    const addPlace = async (event: maplibregl.MapMouseEvent) => {
      event.preventDefault(); const label = window.prompt("Name this place on your map"); if (!label?.trim()) return;
      setSaving(true); setMessage("");
      try {
        const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ savedPlace: { lat: event.lngLat.lat, lng: event.lngLat.lng, label: label.trim() } }) });
        if (!response.ok) throw new Error();
        await reloadMap(); setMessage(`${label.trim()} added to the map.`);
      } catch { setMessage("Place could not be saved. Check its coordinates and try again."); }
      finally { setSaving(false); }
    };
    instance.on("contextmenu", addPlace);
    return () => { window.clearTimeout(resize); instance.off("contextmenu", addPlace); markers.forEach((marker) => marker.remove()); instance.remove(); map.current = null; };
  }, [data, night, enabledKinds, missionsOnly, search]);
  useEffect(() => {
    const instance = map.current;
    if (!instance?.isStyleLoaded() || !data) return;
    const source = instance.getSource("gta-waypoint") as maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    source.setData({ type: "FeatureCollection", features: selected ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[data.center.lng, data.center.lat], [selected.lng, selected.lat]] } }] : [] });
    if (selected) instance.flyTo({ center: [selected.lng, selected.lat], zoom: Math.max(instance.getZoom(), 13), essential: true });
  }, [selected, data]);

  async function acceptMission() {
    if (!selected || selected.status !== "proposed") return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/lifesium/missions/${selected.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "accept" }) });
      if (!response.ok) throw new Error();
      setSelected({ ...selected, status: "active", kind: "mission" }); await reloadMap(); setMessage("Mission accepted.");
    } catch { setMessage("Mission could not be accepted. Try again."); }
    finally { setSaving(false); }
  }

  return <FactoryShell><div className="lifesium-page gta-map-page">
    <div className="gta-map-heading"><div><p className="eyebrow">LIFESIUM / PHUKET</p><h1 className="gta-title">The Map</h1><p className="muted">{data?.center.label || "Phuket"} · {visibleBlips.length} active locations</p></div><div className="gta-map-tools"><label className="gta-map-search"><MapPin size={14}/><input aria-label="Search map locations" placeholder="Search locations" value={search} onChange={(event) => setSearch(event.target.value)}/></label><button type="button" className={`glass-control ${missionsOnly ? "is-selected" : ""}`} onClick={() => setMissionsOnly(!missionsOnly)}><Target size={15}/>Missions only</button><button type="button" className="glass-control" onClick={() => setNight(!night)}>{night ? <Sun size={15}/> : <Moon size={15}/>}Night mode</button><button type="button" className="glass-control" onClick={() => data && map.current?.flyTo({ center: [data.center.lng, data.center.lat], zoom: 12, essential: true })}><Crosshair size={15}/>Home</button></div></div>
    {message && <p className="gta-map-message" role="status">{message}</p>}
    <div className="map-frame gta-map-frame"><aside className="gta-map-legend glass"><p className="eyebrow">CITY LEGEND</p><h2>Locations</h2>{saving && <p className="gta-map-saving">Saving…</p>}{kinds.length === 0 ? <p className="muted">Missions and saved places appear here when they have a location. Right-click the map to add a place.</p> : <><button className={`gta-map-filter ${enabledKinds === null ? "is-on" : ""}`} onClick={() => setEnabledKinds(null)}>All locations <b>{data?.blips.length || 0}</b></button>{kinds.map((kind) => <label className="gta-map-filter" key={kind}><input type="checkbox" checked={enabledKinds === null || enabledKinds.includes(kind)} onChange={(event) => setEnabledKinds(event.target.checked ? [...(enabledKinds || kinds), kind] : (enabledKinds || kinds).filter((item) => item !== kind))}/><span className={`gta-map-dot ${kind}`}/><span>{kind.replaceAll("_", " ")}</span><b>{data?.blips.filter((blip) => blip.kind === kind).length}</b></label>)}</>}</aside><div className="map-canvas" ref={container} />{selected && <aside className="glass map-detail"><button className="map-close" onClick={() => { setSelected(null); setMessage(""); }} aria-label="Close">×</button>{selected.imageUrl && <img className="map-mission-art" src={selected.imageUrl} alt=""/>}<div className="gta-map-detail-person"><CastFace keyName={selected.giverKey} size={56}/><div><p className="eyebrow">{selected.kind.replaceAll("_", " ")}</p><h2>{selected.title}</h2></div></div>{selected.brief && <p className="muted">{selected.brief}</p>}{selected.xpReward != null && <p className="gta-map-xp">+{selected.xpReward} XP</p>}<div className="gta-map-detail-actions">{selected.status === "proposed" && <button className="button primary" type="button" disabled={saving} onClick={() => void acceptMission()}><Check size={15}/>{saving ? "Accepting…" : "Accept mission"}</button>}{selected.href && <Link className="button" href={selected.href}>Open {selected.kind}</Link>}<a className="button" href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`} target="_blank" rel="noreferrer"><Route size={15}/>Set waypoint</a></div></aside>}<span className="gta-map-compass" aria-label="Map centered on Phuket">N</span></div>
    {data?.blips.length === 0 && <p className="muted"><MapPin size={15}/> No location based activity yet. Right-click the map to add your first place.</p>}
  </div></FactoryShell>;
}

"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { FactoryShell } from "./factory-shell";
type Blip = { id: string; kind: string; title: string; lat: number; lng: number; href: string | null };
type Data = { center: { lat: number; lng: number; label?: string }; blips: Blip[] };
export function LifesiumMap() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [selected, setSelected] = useState<Blip | null>(null);
  useEffect(() => { fetch("/api/lifesium/map").then((r) => r.json()).then(setData).catch(() => {}); }, []);
  useEffect(() => {
    if (!data || !container.current) return;
    maplibregl.setWorkerUrl("/maplibre-worker.mjs");
    const instance = new maplibregl.Map({ container: container.current, style: "https://tiles.openfreemap.org/styles/dark", center: [data.center.lng, data.center.lat], zoom: 11, attributionControl: false });
    map.current = instance;
    instance.on("load", () => instance.resize());
    const resize = window.setTimeout(() => instance.resize(), 300);
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    const markers = data.blips.map((blip) => { const el = document.createElement("button"); el.type = "button"; el.className = `map-blip ${blip.kind}`; el.title = blip.title; el.setAttribute("aria-label", blip.title); el.onclick = () => setSelected(blip); return new maplibregl.Marker({ element: el }).setLngLat([blip.lng, blip.lat]).addTo(instance); });
    return () => { window.clearTimeout(resize); markers.forEach((marker) => marker.remove()); instance.remove(); map.current = null; };
  }, [data]);
  return <FactoryShell><div className="lifesium-page"><p className="eyebrow">LIFESIUM / CITY</p><h1 className="gta-title">The Map</h1><p className="muted">{data?.center.label || "Bangkok"} · active missions, captures and saved places</p><div className="map-frame"><div className="map-canvas" ref={container} />{selected && <aside className="glass map-detail"><button className="map-close" onClick={() => setSelected(null)} aria-label="Close">×</button><p className="eyebrow">{selected.kind}</p><h2>{selected.title}</h2>{selected.href && <Link className="button primary" href={selected.href}>Open {selected.kind}</Link>}</aside>}</div>{data?.blips.length === 0 && <p className="muted">No location based activity yet. Missions and captures with a location will appear here.</p>}</div></FactoryShell>;
}

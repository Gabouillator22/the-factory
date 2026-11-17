"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { Check, Crosshair, LocateFixed, MapPin, Moon, Route, Sun, Target, Map as MapIcon, Gamepad2 } from "lucide-react";

import { CastFace } from "./gta/cast-face";
import { loadGoogleMaps } from "../lib/gta/google-maps";

type Blip = { id: string; kind: string; title: string; lat: number; lng: number; href: string | null; brief?: string; giverKey?: string; xpReward?: number; status?: string; imageUrl?: string; mapType?: string; placeId?: string | null; placeRequired?: boolean; regionKey?: string | null; visitedCount?: number };
type Data = { center: { lat: number; lng: number; label?: string }; blips: Blip[]; mapProvider?: string; googleMapsConfigured?: boolean };
const missionKinds = new Set(["main", "side", "daily", "challenge", "story", "random", "bounty", "deadline", "weekly", "urgent", "mission"]);
const fetcher = async () => { const response = await fetch("/api/lifesium/map", { cache: "no-store" }); if (!response.ok) throw new Error("Could not load map locations"); return response.json() as Promise<Data>; };

export function LifesiumMap() {
  const container = useRef<HTMLDivElement>(null);
  const googleContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const playerMarker = useRef<maplibregl.Marker | null>(null);
  const googlePlayerMarker = useRef<any>(null);
  const geolocationWatch = useRef<number | null>(null);
  const googleMap = useRef<any>(null);
  const googleMarkersRef = useRef<any[]>([]);
  const dataRef = useRef<Data | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [data, setData] = useState<Data | null>(null);
  const [selected, setSelected] = useState<Blip | null>(null);
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);
  const [night, setNight] = useState(true);
  const [viewMode, setViewMode] = useState<"mission" | "google">("mission");
  const [googleReady, setGoogleReady] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [missionsOnly, setMissionsOnly] = useState(false);
  const [enabledKinds, setEnabledKinds] = useState<string[] | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [player, setPlayer] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [tracking, setTracking] = useState(false);
  const [followPlayer, setFollowPlayer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);
  dataRef.current = data;
  const kinds = useMemo(() => [...new Set((data?.blips || []).map((blip) => blip.kind))], [data]);
  const visibleBlips = (data?.blips || []).filter((blip) => (enabledKinds === null || enabledKinds.includes(blip.kind)) && (!missionsOnly || missionKinds.has(blip.kind)) && blip.title.toLowerCase().includes(search.toLowerCase()));
  async function reloadMap() { try { setData(await fetcher()); } catch { setMessage("Map locations could not be loaded."); } }
  async function createPlace(lat: number, lng: number) {
    const label = window.prompt("Name this place on your map"); if (!label?.trim()) return;
    const mapType = window.prompt("Location type: home, gym, muay_thai, pool, coworking, coffee, beach, restaurant, market, viewpoint, office, client", "home");
    if (!mapType) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/lifesium/places", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lat, lng, name: label.trim(), mapType }) });
      if (!response.ok) throw new Error();
      await reloadMap(); setMessage(`${label.trim()} added to the map.`);
    } catch { setMessage("Place could not be saved. Check its coordinates and try again."); }
    finally { setSaving(false); }
  }
  useEffect(() => { void reloadMap(); const timer = window.setInterval(() => { if (document.visibilityState === "visible") void reloadMap(); }, 15000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      setWebglAvailable(Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl"))));
    } catch {
      setWebglAvailable(false);
    }
  }, []);
  useEffect(() => () => { if (geolocationWatch.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(geolocationWatch.current); }, []);
  useEffect(() => () => { googlePlayerMarker.current?.setMap(null); googlePlayerMarker.current = null; }, []);
  function toggleLocationTracking() {
    if (geolocationWatch.current !== null) {
      navigator.geolocation.clearWatch(geolocationWatch.current);
      geolocationWatch.current = null;
      setTracking(false);
      setPlayer(null);
      setMessage("Live location stopped. Your coordinates were not saved.");
      return;
    }
    if (!navigator.geolocation) { setMessage("This browser does not provide location access."); return; }
    setMessage("Waiting for your location permission…");
    geolocationWatch.current = navigator.geolocation.watchPosition(
      ({ coords }) => { setPlayer({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }); setTracking(true); setFollowPlayer(true); setMessage("Live location is active for this session only."); },
      (error) => { if (geolocationWatch.current !== null) navigator.geolocation.clearWatch(geolocationWatch.current); geolocationWatch.current = null; setTracking(false); setMessage(error.code === error.PERMISSION_DENIED ? "Location permission was denied. Enable it in your browser to show your player marker." : "Could not read your location. Check device location services and try again."); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/lifesium/pulse?client=1", { cache: "no-store" });
        if (response.ok) { const pulse = await response.json(); if (pulse.spawnMissions) void reloadMap(); }
      } catch { /* The authenticated scheduler remains the primary pulse runner. */ }
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!data || !container.current || map.current || webglAvailable !== true) return;
    maplibregl.setWorkerUrl("/maplibre-worker.mjs");
    const center = dataRef.current?.center || data.center;
    let instance: maplibregl.Map;
    try {
      instance = new maplibregl.Map({ container: container.current, style: `https://tiles.openfreemap.org/styles/${night ? "dark" : "positron"}`, center: [center.lng, center.lat], zoom: 12, attributionControl: false });
    } catch {
      setWebglAvailable(false);
      return;
    }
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
    const addPlace = (event: maplibregl.MapMouseEvent) => { event.preventDefault(); void createPlace(event.lngLat.lat, event.lngLat.lng); };
    instance.on("contextmenu", addPlace);
    return () => { window.clearTimeout(resize); instance.off("contextmenu", addPlace); markersRef.current.forEach((marker) => marker.remove()); markersRef.current = []; instance.remove(); map.current = null; };
  }, [Boolean(data), webglAvailable]);
  useEffect(() => { map.current?.setStyle(`https://tiles.openfreemap.org/styles/${night ? "dark" : "positron"}`); }, [night]);
  useEffect(() => {
    const instance = map.current;
    if (!player || !instance) { playerMarker.current?.remove(); playerMarker.current = null; return; }
    if (!playerMarker.current) {
      const element = document.createElement("div");
      element.className = "gta-player-marker";
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", "Your current location");
      playerMarker.current = new maplibregl.Marker({ element, anchor: "center" }).setLngLat([player.lng, player.lat]).addTo(instance);
    } else playerMarker.current.setLngLat([player.lng, player.lat]);
    if (followPlayer) instance.easeTo({ center: [player.lng, player.lat], duration: 650 });
  }, [player, followPlayer, Boolean(data)]);
  useEffect(() => {
    if (viewMode !== "google" || !data || !googleContainer.current || googleMap.current || !data.googleMapsConfigured) return;
    let cancelled = false;
    void (async () => {
      try {
        const api = await loadGoogleMaps(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "");
        await api.maps.importLibrary("maps");
        if (cancelled || !googleContainer.current) return;
        const instance = new api.maps.Map(googleContainer.current, {
          center: data.center,
          zoom: 13,
          mapTypeControl: true,
          streetViewControl: true,
          fullscreenControl: true,
          zoomControl: true,
          clickableIcons: true,
          gestureHandling: "greedy",
          styles: night ? [
            { elementType: "geometry", stylers: [{ color: "#15151d" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#d2c9df" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#101016" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#332c3d" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#101a2b" }] },
            { featureType: "poi", elementType: "geometry", stylers: [{ color: "#201d2b" }] },
          ] : [],
        });
        googleMap.current = instance;
        api.maps.event.addListener(instance, "rightclick", (event: any) => {
          const point = event.latLng?.toJSON?.();
          if (point) void createPlace(point.lat, point.lng);
        });
        setGoogleReady(true);
        window.setTimeout(() => instance.fitBounds && instance.setCenter(data.center), 80);
      } catch (error) {
        if (!cancelled) setGoogleError(error instanceof Error ? error.message : "Google Maps failed to load.");
      }
    })();
    return () => { cancelled = true; };
  }, [viewMode, Boolean(data?.googleMapsConfigured)]);
  useEffect(() => {
    const instance = googleMap.current;
    if (!instance || !data || !googleReady) return;
    googleMarkersRef.current.forEach((marker) => marker.setMap(null));
    googleMarkersRef.current = [];
    const api = window.google;
    if (!api) return;
    const addOverlay = (blip: Blip, lat: number, lng: number, clustered = false, count = 0) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `map-blip ${clustered ? "cluster" : `${blip.kind} ${blip.mapType || ""}`}`;
      button.title = clustered ? `Expand ${count} locations` : blip.title;
      button.setAttribute("aria-label", clustered ? `Expand ${count} locations` : `${blip.title}${blip.mapType ? `, ${blip.mapType}` : ""}`);
      if (clustered) { button.textContent = String(count); button.onclick = () => setExpandedCluster(`${lat.toFixed(5)}:${lng.toFixed(5)}`); }
      else {
        if (blip.giverKey) {
          const face = document.createElement("img"); face.alt = "";
          face.src = `/cast/${blip.giverKey.replace(/[^a-z0-9_-]/gi, "")}-face.jpg`;
          face.onerror = () => { face.remove(); button.textContent = "●"; };
          button.appendChild(face);
        } else button.textContent = blip.kind === "place" ? "⌂" : blip.kind === "urgent" ? "!" : blip.kind === "home" ? "H" : "●";
        button.onclick = () => setSelected(blip);
      }
      const googleApi = api;
      class LifesiumOverlay extends (googleApi.maps.OverlayView as any) {
        element = button;
        position = new googleApi.maps.LatLng(lat, lng);
        onAdd() { this.getPanes()?.overlayMouseTarget.appendChild(this.element); }
        draw() {
          const pixel = this.getProjection()?.fromLatLngToDivPixel(this.position);
          if (!pixel) return;
          this.element.style.position = "absolute";
          this.element.style.left = `${pixel.x}px`;
          this.element.style.top = `${pixel.y}px`;
          this.element.style.transform = "translate(-50%, -50%)";
        }
        onRemove() { this.element.remove(); }
      }
      const overlay = new LifesiumOverlay();
      overlay.setMap(instance);
      googleMarkersRef.current.push(overlay);
    };
    const groups = new Map<string, Blip[]>();
    for (const blip of visibleBlips) {
      const key = `${blip.lat.toFixed(5)}:${blip.lng.toFixed(5)}`;
      groups.set(key, [...(groups.get(key) || []), blip]);
    }
    for (const [key, group] of groups) {
      if (group.length > 1 && expandedCluster !== key) { addOverlay(group[0], group[0].lat, group[0].lng, true, group.length); continue; }
      group.forEach((blip, index) => {
        const angle = index / Math.max(1, group.length) * Math.PI * 2;
        const radius = group.length > 1 ? 0.00045 : 0;
        addOverlay(blip, blip.lat + Math.sin(angle) * radius, blip.lng + Math.cos(angle) * radius);
      });
    }
    return () => { googleMarkersRef.current.forEach((marker) => marker.setMap(null)); googleMarkersRef.current = []; };
  }, [data, visibleBlips, expandedCluster, googleReady, viewMode]);
  useEffect(() => {
    if (!googleMap.current || !data) return;
    googleMap.current.setOptions({ styles: night ? [
      { elementType: "geometry", stylers: [{ color: "#15151d" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#d2c9df" }] },
      { elementType: "labels.text.stroke", stylers: [{ color: "#101016" }] },
      { featureType: "road", elementType: "geometry", stylers: [{ color: "#332c3d" }] },
      { featureType: "water", elementType: "geometry", stylers: [{ color: "#101a2b" }] },
      { featureType: "poi", elementType: "geometry", stylers: [{ color: "#201d2b" }] },
    ] : [] });
  }, [night]);
  useEffect(() => {
    const api = window.google;
    if (!api || !googleMap.current) return;
    if (!player) { googlePlayerMarker.current?.setMap(null); googlePlayerMarker.current = null; return; }
    const position = new api.maps.LatLng(player.lat, player.lng);
    const maps = api.maps;
    if (!googlePlayerMarker.current) {
      class CurrentPlayerOverlay extends (maps.OverlayView as any) {
        element = document.createElement("div");
        location = position;
        constructor() { super(); this.element.className = "gta-player-marker"; this.element.setAttribute("role", "img"); this.element.setAttribute("aria-label", "Your current location"); }
        onAdd() { this.getPanes()?.overlayMouseTarget.appendChild(this.element); }
        draw() { const pixel = this.getProjection()?.fromLatLngToDivPixel(this.location); if (!pixel) return; this.element.style.position = "absolute"; this.element.style.left = `${pixel.x}px`; this.element.style.top = `${pixel.y}px`; this.element.style.transform = "translate(-50%, -50%)"; }
        onRemove() { this.element.remove(); }
        setPosition(next: any) { this.location = next; this.draw(); }
      }
      googlePlayerMarker.current = new CurrentPlayerOverlay();
      googlePlayerMarker.current.setMap(googleMap.current);
    } else googlePlayerMarker.current.setPosition(position);
    if (followPlayer) googleMap.current.panTo(position);
  }, [player, followPlayer, googleReady, viewMode]);
  useEffect(() => {
    const instance = map.current;
    if (!instance || !data) return;
    markersRef.current.forEach((marker) => marker.remove());
    const groups = new Map<string, Blip[]>();
    for (const blip of visibleBlips) {
      const key = `${blip.lat.toFixed(5)}:${blip.lng.toFixed(5)}`;
      groups.set(key, [...(groups.get(key) || []), blip]);
    }
    const addMarker = (blip: Blip, lat = blip.lat, lng = blip.lng) => {
      const el = document.createElement("button"); el.type = "button"; el.className = `map-blip ${blip.kind} ${blip.mapType || ""}`; el.title = blip.title; el.setAttribute("aria-label", `${blip.title}${blip.mapType ? `, ${blip.mapType}` : ""}`);
      if (blip.giverKey) { const face = document.createElement("img"); face.alt = ""; face.src = `/cast/${blip.giverKey.replace(/[^a-z0-9_-]/gi, "")}-face.jpg`; face.onerror = () => { face.remove(); el.textContent = "●"; }; el.appendChild(face); }
      else el.textContent = blip.kind === "capture" ? "•" : blip.kind === "place" ? "⌂" : blip.kind === "urgent" ? "!" : blip.kind === "home" ? "H" : "●";
      el.onclick = () => setSelected(blip);
      markersRef.current.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(instance));
    };
    for (const [key, group] of groups) {
      if (group.length > 1 && expandedCluster !== key) {
        const el = document.createElement("button"); el.type = "button"; el.className = "map-blip cluster"; el.textContent = String(group.length); el.title = `Expand ${group.length} locations`; el.setAttribute("aria-label", `Expand ${group.length} locations`); el.onclick = () => setExpandedCluster(key);
        markersRef.current.push(new maplibregl.Marker({ element: el }).setLngLat([group[0].lng, group[0].lat]).addTo(instance));
        continue;
      }
      group.forEach((blip, index) => {
        const angle = index / Math.max(1, group.length) * Math.PI * 2;
        const radius = group.length > 1 ? 0.00045 : 0;
        addMarker(blip, blip.lat + Math.sin(angle) * radius, blip.lng + Math.cos(angle) * radius);
      });
    }
  }, [data, visibleBlips, expandedCluster]);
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

  async function assignPlace(placeId: string) {
    if (!selected || !placeId) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/lifesium/missions/${selected.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "assign_place", placeId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Place could not be assigned.");
      setSelected({ ...selected, placeId: result.placeId, mapType: result.mapType, regionKey: result.regionKey, lat: result.location.lat, lng: result.location.lng, title: selected.title });
      await reloadMap(); setMessage("Mission location saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Place could not be assigned."); }
    finally { setSaving(false); }
  }

  async function checkIn() {
    if (!selected?.placeId || !navigator.geolocation) { setMessage("Enable location access on your device to check in."); return; }
    setSaving(true); setMessage("");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const response = await fetch(`/api/lifesium/places/${selected.placeId}/visit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lat: coords.latitude, lng: coords.longitude }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Check-in failed.");
        await reloadMap(); setMessage(result.alreadyVisitedToday ? "You already checked in here today." : "Check-in verified. First visits earn a small exploration bonus.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "Check-in failed."); }
      finally { setSaving(false); }
    }, () => { setSaving(false); setMessage("Location access was unavailable. Allow it in your browser settings and try again."); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }

  if (webglAvailable === false) return <><div className="lifesium-page gta-map-page"><div className="gta-map-heading"><div><p className="eyebrow">L.Y.F.E / PHUKET</p><h1 className="gta-title">The Map</h1><p className="muted">Static mission list · WebGL unavailable</p></div></div><section className="gta-map-static" aria-label="Nearby missions"><div><h2>Nearby missions</h2><p>Your device cannot render the interactive map. Every located mission remains available below.</p></div><div className="gta-map-static-list">{visibleBlips.map((blip) => <button type="button" key={blip.id} onClick={() => setSelected(blip)}><span className={`gta-map-dot ${blip.kind}`} /><span><strong>{blip.title}</strong><small>{blip.mapType?.replaceAll("_", " ") || blip.kind.replaceAll("_", " ")}</small></span><b>{blip.xpReward == null ? "" : `+${blip.xpReward} XP`}</b></button>)}{!visibleBlips.length && <p>No located missions are active.</p>}</div>{selected && <aside className="life-card gta-map-static-detail"><button className="map-close" onClick={() => setSelected(null)} aria-label="Close">×</button><h2>{selected.title}</h2>{selected.brief && <p>{selected.brief}</p>}<div className="gta-map-detail-actions">{selected.href && <Link className="button" href={selected.href}>Open mission</Link>}<a className="button primary" href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`} target="_blank" rel="noreferrer"><Route size={15}/>Route</a></div></aside>}</section></div></>;

  return <><div className="lifesium-page gta-map-page">
    <div className="gta-map-heading"><div><p className="eyebrow">L.Y.F.E / PHUKET</p><h1 className="gta-title">The Map</h1><p className="muted">{data?.center.label || "Phuket"} · {visibleBlips.length} active locations</p></div><div className="gta-map-tools"><label className="gta-map-search"><MapPin size={14}/><input aria-label="Search map locations" placeholder="Search locations" value={search} onChange={(event) => setSearch(event.target.value)}/></label><button type="button" className={`glass-control ${missionsOnly ? "is-selected" : ""}`} onClick={() => setMissionsOnly(!missionsOnly)}><Target size={15}/>Missions only</button><button type="button" className="glass-control" onClick={() => setNight(!night)}>{night ? <Sun size={15}/> : <Moon size={15}/>}Night mode</button><button type="button" className="glass-control" onClick={() => { if (!data) return; if (viewMode === "google" && googleMap.current) { googleMap.current.panTo(data.center); googleMap.current.setZoom(13); } else map.current?.flyTo({ center: [data.center.lng, data.center.lat], zoom: 12, essential: true }); }}><Crosshair size={15}/>Home</button></div></div>
    <div className="gta-location-controls"><button type="button" className={`glass-control ${tracking ? "is-selected is-live" : ""}`} onClick={toggleLocationTracking}><LocateFixed size={16}/>{tracking ? "Stop live location" : "Show my location"}</button>{player && <span role="status">PLAYER · ±{Math.max(1, Math.round(player.accuracy))} m</span>}</div>
    <div className="gta-map-mode-switch" role="tablist" aria-label="Map view"><button type="button" role="tab" aria-selected={viewMode === "mission"} className={viewMode === "mission" ? "is-active" : ""} onClick={() => setViewMode("mission")}><Gamepad2 size={16}/>Mission map<span>Skynet locations, missions and routes</span></button><button type="button" role="tab" aria-selected={viewMode === "google"} className={viewMode === "google" ? "is-active" : ""} disabled={!data?.googleMapsConfigured} title={!data?.googleMapsConfigured ? "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable the Google Maps layer" : undefined} onClick={() => { if (data?.googleMapsConfigured) { setGoogleError(""); setViewMode("google"); } }}><MapIcon size={16}/>Google Maps<span>{data?.googleMapsConfigured ? "Google map with mission overlay" : "API key required"}</span></button></div>
    {!data?.googleMapsConfigured && <p className="gta-map-message">Google Maps mode needs a restricted browser key with Maps JavaScript API enabled. The mission map remains available.</p>}
    {googleError && <p className="gta-map-message" role="alert">{googleError}</p>}
    {message && <p className="gta-map-message" role="status">{message}</p>}
    <div className={`map-frame gta-map-frame ${viewMode === "google" ? "is-google-view" : "is-mission-view"}`}><aside className="gta-map-legend glass"><p className="eyebrow">{viewMode === "google" ? "GOOGLE MAPS LAYER" : "CITY LEGEND"}</p><h2>{viewMode === "google" ? "Your world" : "Locations"}</h2>{saving && <p className="gta-map-saving">Saving…</p>}{kinds.length === 0 ? <p className="muted">Missions and saved places appear here when they have a location. Right-click the map to add a place.</p> : <><button className={`gta-map-filter ${enabledKinds === null ? "is-on" : ""}`} onClick={() => setEnabledKinds(null)}>All locations <b>{data?.blips.length || 0}</b></button>{kinds.map((kind) => <label className="gta-map-filter" key={kind}><input type="checkbox" checked={enabledKinds === null || enabledKinds.includes(kind)} onChange={(event) => setEnabledKinds(event.target.checked ? [...(enabledKinds || kinds), kind] : (enabledKinds || kinds).filter((item) => item !== kind))}/><span className={`gta-map-dot ${kind}`}/><span>{kind.replaceAll("_", " ")}</span><b>{data?.blips.filter((blip) => blip.kind === kind).length}</b></label>)}</>}</aside><div className={`map-canvas ${viewMode === "mission" ? "is-visible" : "is-hidden"}`} ref={container} /><div className={`map-canvas google-map-canvas ${viewMode === "google" ? "is-visible" : "is-hidden"}`} ref={googleContainer} />{selected && <aside className="glass map-detail"><button className="map-close" onClick={() => { setSelected(null); setMessage(""); }} aria-label="Close">×</button>{selected.imageUrl && <img className="map-mission-art" src={selected.imageUrl} alt=""/>}<div className="gta-map-detail-person"><CastFace keyName={selected.giverKey} size={56}/><div><p className="eyebrow">{selected.kind.replaceAll("_", " ")}</p><h2>{selected.title}</h2></div></div>{selected.brief && <p className="muted">{selected.brief}</p>}{selected.xpReward != null && <p className="gta-map-xp">+{selected.xpReward} XP</p>}{selected.placeRequired && <p className="gta-map-message">Choose or add a place on the map before starting this location-based mission.</p>}{!selected.placeId && data?.blips.some((blip) => blip.placeId && blip.id !== selected.id && (!selected.mapType || blip.kind === selected.mapType)) && <label className="gta-map-place-picker">Assign a saved place<select defaultValue="" disabled={saving} onChange={(event) => void assignPlace(event.target.value)}><option value="">Choose location…</option>{data.blips.filter((blip) => blip.placeId && blip.id !== selected.id && (!selected.mapType || blip.kind === selected.mapType)).map((blip) => <option value={blip.placeId!} key={blip.placeId}>{blip.title}</option>)}</select></label>}<div className="gta-map-detail-actions">{selected.status === "proposed" && <button className="button primary" type="button" disabled={saving} onClick={() => void acceptMission()}><Check size={15}/>{saving ? "Accepting…" : "Accept mission"}</button>}{selected.placeId && <button className="button" type="button" disabled={saving} onClick={() => void checkIn()}><MapPin size={15}/>Check in</button>}{selected.href && <Link className="button" href={selected.href}>Open {selected.kind}</Link>}<a className="button" href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`} target="_blank" rel="noreferrer"><Route size={15}/>Set waypoint</a></div></aside>}<span className="gta-map-compass" aria-label="Map centered on Phuket">N</span></div>
    {data?.blips.length === 0 && <p className="muted"><MapPin size={15}/> No location based activity yet. Right-click the map to add your first place.</p>}
  </div></>;
}

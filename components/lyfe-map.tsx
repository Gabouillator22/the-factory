"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { Check, Crosshair, House, LocateFixed, MapPin, Plus, Route, Search, X } from "lucide-react";
import "../app/lyfe-map.css";
import { PIN_COLOR, PIN_LABEL, RARITY_COLOR, RARITY_NAME, pinIcon, pinSvg } from "../lib/gta/pin-icons";

type Mission = { title: string; rarity: string; pts: number };
type Pin = {
  id: string;
  kind: string;
  pin: string;
  category: string;
  title: string;
  lat: number;
  lng: number;
  brief?: string;
  giverKey?: string;
  xpReward?: number;
  pts?: number | null;
  status?: string;
  placeId?: string | null;
  rarity?: string | null;
  zone?: string | null;
  collection?: string | null;
  visitedCount?: number;
  href?: string | null;
  missions?: Mission[];
  encounter?: { key: string; name: string; parts: [string, string][]; unlock: string } | null;
  autoPlaced?: boolean;
};
type Data = {
  center: { lat: number; lng: number; label?: string };
  unplaced: number;
  safehouse: { id: string; name: string; lat: number; lng: number } | null;
  blips: Pin[];
};
type Geo = { lat: number; lng: number; label: string };

const ISLAND: maplibregl.LngLatBoundsLike = [
  [98.24, 7.72],
  [98.47, 8.22],
];
const STYLE = "https://tiles.openfreemap.org/styles/dark";
const FILTERS = ["all", "main", "activity", "encounter", "collectible"] as const;
const pretty = (value?: string | null) => (value || "").replaceAll("_", " ");

export function LyfeMap() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const playerMarker = useRef<maplibregl.Marker | null>(null);
  const draftMarker = useRef<maplibregl.Marker | null>(null);
  const watch = useRef<number | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [selected, setSelected] = useState<Pin | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [zoomTick, setZoomTick] = useState(0);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [draft, setDraft] = useState<Geo | null>(null);
  const [address, setAddress] = useState("");
  const [name, setName] = useState("Safehouse");
  const [results, setResults] = useState<Geo[]>([]);
  const [started, setStarted] = useState<Record<string, boolean>>({});
  const pickRef = useRef(false);
  pickRef.current = pickMode;

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/lifesium/map", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setData(await response.json());
    } catch {
      setToast("Map locations could not be loaded.");
    }
  }, []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      setWebgl(Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl")));
    } catch {
      setWebgl(false);
    }
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: 0 };
    for (const blip of data?.blips || []) {
      if (blip.pin === "capture") continue;
      result.all++;
      result[blip.pin] = (result[blip.pin] || 0) + 1;
    }
    return result;
  }, [data]);
  const visible = useMemo(
    () =>
      (data?.blips || []).filter(
        (blip) =>
          blip.pin !== "capture" && (filter === "all" || blip.pin === filter || blip.pin === "safehouse"),
      ),
    [data, filter],
  );

  // Map instance
  useEffect(() => {
    if (!container.current || map.current || webgl !== true) return;
    maplibregl.setWorkerUrl("/maplibre-worker.mjs");
    let instance: maplibregl.Map;
    try {
      instance = new maplibregl.Map({
        container: container.current,
        style: STYLE,
        bounds: ISLAND,
        fitBoundsOptions: { padding: { top: 120, bottom: 140, left: 16, right: 16 } },
        attributionControl: false,
        pitchWithRotate: false,
        dragRotate: false,
      });
    } catch {
      setWebgl(false);
      return;
    }
    map.current = instance;
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
    instance.on("load", () => {
      instance.resize();
      setReady(true);
    });
    instance.on("zoomend", () => setZoomTick((tick) => tick + 1));
    instance.on("moveend", () => setZoomTick((tick) => tick + 1));
    instance.on("click", (event) => {
      if (pickRef.current) {
        setDraft({ lat: event.lngLat.lat, lng: event.lngLat.lng, label: "Dropped pin" });
        setPickMode(false);
        setPanel(true);
      }
    });
    instance.on("contextmenu", (event) => {
      event.preventDefault();
      setDraft({ lat: event.lngLat.lat, lng: event.lngLat.lng, label: "Dropped pin" });
      setPanel(true);
    });
    const resize = () => instance.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];
      instance.remove();
      map.current = null;
      setReady(false);
    };
  }, [webgl]);

  // Pins, clustered by screen distance so the island never turns into a wall of icons
  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    const zoom = instance.getZoom();
    const cell = zoom < 11.6 ? 70 : zoom < 12.8 ? 56 : zoom < 14 ? 44 : zoom < 15 ? 30 : 0;
    const pinEl = (blip: Pin) => {
      const el = document.createElement("button");
      el.type = "button";
      const color = PIN_COLOR[blip.pin] || "#fff";
      el.className = `lm-pin ${blip.pin}${selected?.id === blip.id ? " is-selected" : ""}${blip.rarity === "L" || blip.rarity === "E" ? " is-rare" : ""}`;
      el.style.setProperty("--c", color);
      el.setAttribute("aria-label", `${blip.title}, ${pretty(blip.category)}`);
      el.innerHTML = pinSvg(blip.category, blip.pin);
      if (blip.rarity && blip.pin !== "safehouse") {
        const dot = document.createElement("i");
        dot.style.background = RARITY_COLOR[blip.rarity];
        el.appendChild(dot);
      }
      if (zoom >= 13.4 || blip.pin === "safehouse") {
        const label = document.createElement("span");
        label.textContent = blip.title;
        el.appendChild(label);
      }
      el.onclick = (event) => {
        event.stopPropagation();
        setSelected(blip);
        setPanel(false);
      };
      return el;
    };
    const groups = new Map<string, Pin[]>();
    for (const blip of visible) {
      if (!cell || blip.pin === "safehouse") {
        groups.set(`s:${blip.id}`, [blip]);
        continue;
      }
      const point = instance.project([blip.lng, blip.lat]);
      const key = `${Math.floor(point.x / cell)}:${Math.floor(point.y / cell)}`;
      groups.set(key, [...(groups.get(key) || []), blip]);
    }
    for (const group of groups.values()) {
      if (group.length === 1) {
        markers.current.push(
          new maplibregl.Marker({ element: pinEl(group[0]), anchor: "center" })
            .setLngLat([group[0].lng, group[0].lat])
            .addTo(instance),
        );
        continue;
      }
      const lat = group.reduce((sum, blip) => sum + blip.lat, 0) / group.length,
        lng = group.reduce((sum, blip) => sum + blip.lng, 0) / group.length;
      const top =
        ["main", "random", "encounter", "activity", "collectible"].find((kind) =>
          group.some((blip) => blip.pin === kind),
        ) || "activity";
      const el = document.createElement("button");
      el.type = "button";
      el.className = "lm-cluster";
      el.style.setProperty("--c", PIN_COLOR[top]);
      el.textContent = String(group.length);
      el.setAttribute("aria-label", `${group.length} locations, zoom in`);
      el.onclick = (event) => {
        event.stopPropagation();
        instance.easeTo({ center: [lng, lat], zoom: Math.min(16, instance.getZoom() + 2), duration: 500 });
      };
      markers.current.push(
        new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([lng, lat]).addTo(instance),
      );
    }
  }, [visible, ready, zoomTick, selected?.id]);

  useEffect(
    () => () => {
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    },
    [],
  );
  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;
    draftMarker.current?.remove();
    draftMarker.current = null;
    if (!draft) return;
    const el = document.createElement("div");
    el.className = "lm-draft";
    draftMarker.current = new maplibregl.Marker({ element: el })
      .setLngLat([draft.lng, draft.lat])
      .addTo(instance);
    instance.easeTo({
      center: [draft.lng, draft.lat],
      zoom: Math.max(instance.getZoom(), 15),
      duration: 600,
    });
  }, [draft, ready]);

  function locate(): Promise<Geo | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setToast("This browser does not provide location access.");
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, label: "My location" }),
        () => {
          setToast("Location permission was denied. Enable it in Settings to use it.");
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
      );
    });
  }
  async function showMe() {
    const instance = map.current;
    if (!instance) return;
    const spot = await locate();
    if (!spot) return;
    playerMarker.current?.remove();
    const el = document.createElement("div");
    el.className = "lm-me";
    playerMarker.current = new maplibregl.Marker({ element: el })
      .setLngLat([spot.lng, spot.lat])
      .addTo(instance);
    instance.easeTo({ center: [spot.lng, spot.lat], zoom: 15, duration: 700 });
  }
  async function searchAddress() {
    if (address.trim().length < 3) return;
    setBusy(true);
    setResults([]);
    try {
      const response = await fetch(`/api/lifesium/geocode?q=${encodeURIComponent(address.trim())}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setResults(body.results || []);
      if (!(body.results || []).length) setToast("No match. Try the street and the district, or drop a pin.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Address search failed.");
    } finally {
      setBusy(false);
    }
  }
  async function saveSafehouse() {
    if (!draft) return;
    setBusy(true);
    try {
      const response = await fetch("/api/lifesium/places", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Safehouse",
          lat: draft.lat,
          lng: draft.lng,
          mapType: "safehouse",
          makeHome: !data?.safehouse,
        }),
      });
      if (!response.ok) throw new Error();
      setPanel(false);
      setDraft(null);
      setResults([]);
      setAddress("");
      await load();
      setToast("Safehouse saved. Home missions will point here.");
    } catch {
      setToast("Safehouse could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function startAtlas(pin: Pin, mission: Mission) {
    setBusy(true);
    try {
      const response = await fetch("/api/lifesium/atlas/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ placeId: pin.placeId, title: mission.title }),
      });
      if (!response.ok) throw new Error();
      setStarted((current) => ({ ...current, [`${pin.id}:${mission.title}`]: true }));
      setToast("Mission started. Capture your proof when you arrive.");
      await load();
    } catch {
      setToast("Mission could not be started. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function accept(pin: Pin) {
    setBusy(true);
    try {
      const response = await fetch(`/api/lifesium/missions/${pin.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      if (!response.ok) throw new Error();
      setSelected({ ...pin, status: "active" });
      setToast("Mission accepted.");
      await load();
    } catch {
      setToast("Mission could not be accepted. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function checkIn(pin: Pin) {
    if (!pin.placeId) return;
    const spot = await locate();
    if (!spot) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/lifesium/places/${pin.placeId}/visit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lat: spot.lat, lng: spot.lng }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Check-in failed.");
      setToast(
        body.alreadyVisitedToday
          ? "You already checked in here today."
          : "Checked in. First visits earn an exploration bonus.",
      );
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Check-in failed.");
    } finally {
      setBusy(false);
    }
  }

  const route = (pin: Pin) => `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;
  const SelectedIcon = selected ? pinIcon(selected.category, selected.pin) : null;

  const sheet = selected && (
    <aside className="lm-sheet" role="dialog" aria-label={selected.title}>
      <button className="lm-x" onClick={() => setSelected(null)} aria-label="Close">
        <X size={18} />
      </button>
      <div className="lm-sheet-head">
        <span className="lm-tile" style={{ ["--c" as string]: PIN_COLOR[selected.pin] }}>
          {SelectedIcon && <SelectedIcon size={22} strokeWidth={2.2} />}
        </span>
        <div>
          <h2>{selected.title}</h2>
          <p>
            {PIN_LABEL[selected.pin] || "Location"} · {pretty(selected.category)}
            {selected.zone ? ` · ${pretty(selected.zone)}` : ""}
          </p>
        </div>
      </div>
      <div className="lm-chips">
        {selected.rarity && (
          <b className="lm-rarity" style={{ ["--c" as string]: RARITY_COLOR[selected.rarity] }}>
            {RARITY_NAME[selected.rarity]}
          </b>
        )}
        {selected.collection && <span>Collection · {pretty(selected.collection)}</span>}
        {selected.visitedCount ? (
          <span>Visited {selected.visitedCount}×</span>
        ) : selected.pin !== "main" && selected.pin !== "safehouse" ? (
          <span>Not visited yet</span>
        ) : null}
        {selected.pts ? <b className="lm-pts">+{selected.pts} pts</b> : null}
      </div>
      {selected.brief && <p className="lm-brief">{selected.brief}</p>}
      {selected.missions && selected.missions.length > 0 && (
        <ul className="lm-missions">
          {selected.missions.map((mission) => (
            <li key={mission.title}>
              <div>
                <strong>{mission.title}</strong>
                <small>
                  {RARITY_NAME[mission.rarity]} · +{mission.pts} pts
                </small>
              </div>
              {started[`${selected.id}:${mission.title}`] ? (
                <span className="lm-started">
                  <Check size={14} />
                  Started
                </span>
              ) : (
                <button disabled={busy} onClick={() => void startAtlas(selected, mission)}>
                  Start
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {selected.encounter && (
        <div className="lm-encounter">
          <strong>{selected.encounter.name}</strong>
          <ol>
            {selected.encounter.parts.map(([text, rarity], index) => (
              <li key={text}>
                <span style={{ background: RARITY_COLOR[rarity] }} />
                {index + 1}. {text}
              </li>
            ))}
          </ol>
          <small>Unlocks: {selected.encounter.unlock}</small>
        </div>
      )}
      <div className="lm-actions">
        {selected.status === "proposed" && (
          <button className="is-primary" disabled={busy} onClick={() => void accept(selected)}>
            <Check size={16} />
            Accept
          </button>
        )}
        {selected.placeId && selected.pin !== "safehouse" && (
          <button disabled={busy} onClick={() => void checkIn(selected)}>
            <MapPin size={16} />
            Check in
          </button>
        )}
        {selected.href && <Link href={selected.href}>Open</Link>}
        <a href={route(selected)} target="_blank" rel="noreferrer">
          <Route size={16} />
          Route
        </a>
      </div>
    </aside>
  );

  if (webgl === false)
    return (
      <div className="lm-root lm-fallback">
        <header className="lm-top">
          <div className="lm-title">
            <b>L.Y.F.E</b>
            <span>Phuket</span>
          </div>
        </header>
        <div className="lm-list">
          <p>Your device cannot draw the interactive map, so every located pin is listed here.</p>
          {visible.map((blip) => {
            const Icon = pinIcon(blip.category, blip.pin);
            return (
              <button key={blip.id} onClick={() => setSelected(blip)}>
                <span className="lm-tile" style={{ ["--c" as string]: PIN_COLOR[blip.pin] }}>
                  <Icon size={18} />
                </span>
                <strong>{blip.title}</strong>
                <small>{pretty(blip.category)}</small>
              </button>
            );
          })}
        </div>
        {sheet}
      </div>
    );

  return (
    <div className="lm-root">
      <div className="lm-canvas" ref={container} />
      <header className="lm-top">
        <div className="lm-title">
          <b>L.Y.F.E</b>
          <span>Phuket · {counts.all || 0} pins</span>
        </div>
        <nav className="lm-filters" aria-label="Pin filters">
          {FILTERS.map((item) => (
            <button
              key={item}
              className={filter === item ? "is-on" : ""}
              style={item !== "all" ? { ["--c" as string]: PIN_COLOR[item] } : undefined}
              onClick={() => setFilter(item)}
            >
              {item !== "all" && <i />}
              {item === "all" ? "All" : PIN_LABEL[item]}
              <em>{counts[item] || 0}</em>
            </button>
          ))}
        </nav>
      </header>
      <div className="lm-fabs">
        <button
          onClick={() =>
            map.current?.fitBounds(ISLAND, {
              padding: { top: 120, bottom: 140, left: 16, right: 16 },
              duration: 700,
            })
          }
          aria-label="Whole island"
        >
          <Crosshair size={20} />
        </button>
        <button onClick={() => void showMe()} aria-label="My location">
          <LocateFixed size={20} />
        </button>
        <button
          className="is-gold"
          onClick={() => {
            setSelected(null);
            setPanel(true);
          }}
          aria-label="Set safehouse"
        >
          <House size={20} />
        </button>
      </div>
      {data && data.unplaced > 0 && !selected && !panel && (
        <Link href="/missions" className="lm-unplaced">
          {data.unplaced} mission{data.unplaced > 1 ? "s" : ""} need a place · set a safehouse
        </Link>
      )}
      {pickMode && (
        <div className="lm-pickbar">
          Tap the map to drop your safehouse <button onClick={() => setPickMode(false)}>Cancel</button>
        </div>
      )}
      {toast && (
        <p className="lm-toast" role="status">
          {toast}
        </p>
      )}
      {sheet}
      {panel && (
        <aside className="lm-sheet lm-safe" role="dialog" aria-label="Set your safehouse">
          <button
            className="lm-x"
            onClick={() => {
              setPanel(false);
              setDraft(null);
              setPickMode(false);
            }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
          <div className="lm-sheet-head">
            <span className="lm-tile" style={{ ["--c" as string]: PIN_COLOR.safehouse }}>
              <House size={22} />
            </span>
            <div>
              <h2>{data?.safehouse ? "Add a safehouse" : "Set your safehouse"}</h2>
              <p>Home missions, sleep and the morning protocol point here.</p>
            </div>
          </div>
          <form
            className="lm-search"
            onSubmit={(event) => {
              event.preventDefault();
              void searchAddress();
            }}
          >
            <Search size={16} />
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Type your address"
              aria-label="Address"
            />
            <button disabled={busy || address.trim().length < 3}>Search</button>
          </form>
          {results.length > 0 && (
            <ul className="lm-results">
              {results.map((result) => (
                <li key={`${result.lat}${result.lng}`}>
                  <button
                    onClick={() => {
                      setDraft(result);
                      setResults([]);
                    }}
                  >
                    {result.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="lm-actions lm-actions-wrap">
            <button
              onClick={async () => {
                const spot = await locate();
                if (spot) setDraft(spot);
              }}
            >
              <LocateFixed size={16} />
              Use my location
            </button>
            <button
              onClick={() => {
                setPickMode(true);
                setPanel(false);
              }}
            >
              <MapPin size={16} />
              Drop a pin
            </button>
          </div>
          {draft && (
            <div className="lm-draft-form">
              <p>{draft.label}</p>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-label="Safehouse name"
                maxLength={60}
              />
              <button className="is-primary" disabled={busy} onClick={() => void saveSafehouse()}>
                <Plus size={16} />
                Save safehouse
              </button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, Disc3, Settings2, Volume2, VolumeX } from "lucide-react";

const stations = [
  { key: "vice_fm", name: "VICE FM", dj: "THE MUSE", color: "var(--g-vice-pink)" },
  { key: "goggins_fm", name: "GOGGINS FM", dj: "GOGGINS", color: "var(--g-vice-orange)" },
  { key: "operator_radio", name: "OPERATOR RADIO", dj: "THE OPERATOR", color: "var(--g-mission)" },
  { key: "lav_lounge", name: "LAV LOUNGE", dj: "THE HEALER", color: "var(--g-vice-cyan)" },
  { key: "healer_waves", name: "HEALER WAVES", dj: "THE HEALER", color: "var(--g-side)" },
  { key: "naval_longwave", name: "NAVAL LONGWAVE", dj: "THE ANALYST", color: "var(--g-challenge)" },
  { key: "jocko_0430", name: "JOCKO 0430", dj: "JOCKO", color: "var(--g-heat)" },
  { key: "builder_lab", name: "BUILDER LAB", dj: "THE BUILDER", color: "var(--g-cash)" },
];
const fetcher = (url: string) => fetch(url).then((response) => response.json());
function playlistId(value: unknown) { const match = String(value || "").match(/(?:spotify\.com\/(?:embed\/)?playlist\/|^)([A-Za-z0-9]{22})(?:\?|$)/); return match?.[1] || ""; }

export function Radio({ compact = false }: { compact?: boolean }) {
  const { data, mutate } = useSWR("/api/settings", fetcher);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const config = data?.gameSettings || {};
  const selected = stations.find((station) => station.key === config.station) || stations[0];
  const index = stations.findIndex((station) => station.key === selected.key);
  const id = playlistId(config.playlists?.[selected.key]);
  const savedStations = stations.filter((station) => playlistId(config.playlists?.[station.key]));
  const cycle = async (step: number) => {
    const station = stations[(index + step + stations.length) % stations.length];
    await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameSettings: { ...config, station: station.key } }) });
    mutate();
  };
  const save = async () => {
    const playlists = { ...(config.playlists || {}), ...draft };
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameSettings: { ...config, playlists } }) });
    if (response.ok) { setSettingsOpen(false); setDraft({}); mutate(); }
  };
  const frame = useMemo(() => id ? `https://open.spotify.com/embed/playlist/${id}?theme=0` : null, [id]);
  return <section className={`gta-radio ${compact ? "is-compact" : ""}`} style={{ "--station-color": selected.color } as React.CSSProperties} aria-label="Radio">
    <header className="gta-radio-head"><div><p className="eyebrow">LIFESIUM RADIO</p><h2>{selected.name}</h2></div><button type="button" className="glass-control" aria-label="Radio settings" onClick={() => setSettingsOpen(!settingsOpen)}><Settings2 size={15}/></button></header>
    <div className="gta-radio-wheel"><button type="button" aria-label="Previous station" onClick={() => void cycle(-1)}><ChevronLeft/></button><div className="gta-radio-disc"><Disc3 size={36}/><strong>{selected.name}</strong><small>{selected.dj}</small></div><button type="button" aria-label="Next station" onClick={() => void cycle(1)}><ChevronRight/></button></div>
    {savedStations.length > 0 && <nav className="gta-radio-playlists" aria-label="Your Spotify playlists"><span className="eyebrow">YOUR PLAYLISTS</span><div>{savedStations.map((station) => <button type="button" key={station.key} className={selected.key === station.key ? "is-active" : ""} onClick={() => void fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameSettings: { ...config, station: station.key } }) }).then(() => mutate())}>{station.name}</button>)}</div></nav>}
    {frame ? <iframe className="gta-radio-player" title={`${selected.name} Spotify playlist`} src={frame} allow="encrypted-media; clipboard-write; fullscreen; picture-in-picture" loading="lazy" /> : <div className="gta-radio-empty"><VolumeX size={17}/><span>No playlist yet</span><small>Add a Spotify playlist link in radio settings.</small></div>}
    {settingsOpen && <div className="gta-radio-settings"><p className="eyebrow">STATION PLAYLISTS</p>{stations.map((station) => <label key={station.key}><span>{station.name}</span><input aria-label={`${station.name} Spotify playlist`} placeholder="Paste Spotify playlist URL" value={draft[station.key] ?? config.playlists?.[station.key] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [station.key]: event.target.value }))}/></label>)}<button type="button" className="button primary" onClick={() => void save()}>Save playlists</button></div>}
    <footer className="gta-radio-footer"><span><Volume2 size={13}/> Click play to listen</span><small>No autoplay</small></footer>
  </section>;
}

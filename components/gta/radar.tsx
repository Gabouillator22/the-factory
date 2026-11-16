"use client";
import Link from "next/link";
import useSWR from "swr";
import { Crosshair } from "lucide-react";

type Blip = { id: string; kind: string; title: string; lat: number; lng: number };
type MapData = { center: { lat: number; lng: number; label?: string }; blips: Blip[] };
const fetcher = (url: string) => fetch(url).then((response) => response.json());
export function RadarWidget() {
  const { data } = useSWR<MapData>("/api/lifesium/map", fetcher, { refreshInterval: 30000, keepPreviousData: true });
  const center = data?.center;
  const blips = (data?.blips || []).slice(0, 18);
  return <Link href="/map" className="gta-radar" aria-label="Open city map radar">
    <span className="gta-radar-label"><Crosshair size={12}/>CITY RADAR</span>
    <div className="gta-radar-screen"><i className="gta-radar-sweep"/><i className="gta-radar-player"/>{center && blips.map((blip, index) => { const x = 50 + Math.max(-43, Math.min(43, (blip.lng - center.lng) * 250)); const y = 50 - Math.max(-38, Math.min(38, (blip.lat - center.lat) * 250)); return <i key={blip.id} className={`gta-radar-blip ${blip.kind}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${index * 80}ms` }} title={blip.title}/>; })}<span className="gta-radar-street">PHUKET</span></div>
    <span className="gta-radar-footer">{center?.label || "PHUKET"} <b>{blips.length} BLIPS</b></span>
  </Link>;
}

"use client";
import useSWR from "swr";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FactoryShell } from "../../../components/factory-shell";
import { GlassCard, Skeleton } from "../../../components/ui";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function Page() {
  const { key } = useParams<{ key: string }>();
  const { data } = useSWR(key ? `/api/lifesium/cast/${encodeURIComponent(key)}` : null, fetcher);
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  if (data.error) return <FactoryShell><GlassCard><h1>{data.error}</h1><Link href="/cast" className="text-link">Back to cast</Link></GlassCard></FactoryShell>;
  const { person, missions, perks } = data;
  return <FactoryShell><div className="lifesium-page"><div className="page-head"><div><p className="eyebrow">Life · Cast</p><h1>{person.name}</h1><p className="muted">{person.title}</p></div><Link href="/cast" className="button">Back to cast</Link></div>
    <div className="cast-detail-grid"><div className="glass life-card cast-detail-portrait">{person.portraitUrl ? <img src={person.portraitUrl} alt={`${person.name} portrait`} /> : <span className="character-silhouette" />}</div><div className="cast-detail-content">
      <GlassCard className="life-card"><p className="eyebrow">{person.circle} · {person.domain}</p><h2>{person.name}</h2><p>{person.voice}</p><div className="cast-meta"><span>Affinity {person.affinity}</span><span>Unlock level {person.unlockLevel}</span></div>{person.playlistUrl && <a className="button primary" href={person.playlistUrl} target="_blank" rel="noopener noreferrer">Tune in</a>}</GlassCard>
      <GlassCard className="life-card"><h2>Perks</h2><div className="cast-perks">{perks.map((perk: any) => <span className={`status ${perk.unlocked ? "active" : ""}`} key={perk.threshold}>Affinity {perk.threshold} · {perk.unlocked ? "Unlocked" : "Locked"}</span>)}</div></GlassCard>
      <GlassCard className="life-card"><h2>Missions</h2>{missions.length ? missions.map((mission: any) => <div className="item" key={mission.id}><div className="item-body"><strong>{mission.title}</strong><small>{mission.status} · {mission.xpReward} XP</small></div></div>) : <p className="muted">No missions from this character yet.</p>}</GlassCard>
    </div></div></div></FactoryShell>;
}

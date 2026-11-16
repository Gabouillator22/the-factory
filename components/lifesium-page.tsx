"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { FactoryShell } from "./factory-shell";
import { GlassCard } from "./ui";
import { useGtaOverlayStore } from "../lib/gta/overlay-store";

const getJson = (url: string) => fetch(url).then(r => r.json());
function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) { return <div className="page-head"><div><p className="eyebrow">Life</p><h1>{title}</h1></div>{action}</div>; }
function Card({ children }: { children: React.ReactNode }) { return <GlassCard className="life-card">{children}</GlassCard>; }

export function CharacterPage() {
  const { data } = useSWR("/api/lifesium/character", getJson);
  const { data: hud } = useSWR("/api/lifesium/hud", getJson);
  const { data: cast } = useSWR("/api/lifesium/cast", getJson);
  const { data: habits } = useSWR("/api/lifesium/habits", getJson);
  if (!data?.character) return <FactoryShell><div className="lifesium-page"><SectionHeader title="Character" /><Card>Loading character…</Card></div></FactoryShell>;
  const c = data.character;
  const rankKey = String(c.rankTitle || "rookie").toLowerCase();
  const splash = c.meta?.splashUrls?.[rankKey] || c.meta?.splash_urls?.[rankKey];
  const castRows = Array.isArray(cast) ? cast : [];
  const domains = Object.entries(data.domains || {}) as [string, number][];
  const maxPoints = Math.max(1, ...domains.map(([, value]) => Number(value) || 0));
  const rivalRows = (data.rivals || []).map((r: any) => ({ ...r, person: castRows.find((person: any) => person.key === r.rivalKey) }));
  const done = (Array.isArray(habits) ? habits : []).filter((h: any) => h.loggedToday).length;
  return <FactoryShell><div className="lifesium-page character-page">
    <SectionHeader title="Character" />
    <section className="glass life-card character-hero" style={splash ? { backgroundImage: `linear-gradient(rgba(0,0,0,.7),rgba(0,0,0,.86)),url(${splash})` } : undefined}>
      <div className="character-medallion">{c.portraitUrl ? <img src={c.portraitUrl} alt="Your character portrait" /> : <span className="character-silhouette" aria-label="Portrait not uploaded" />}</div>
      <div className="character-hero-copy"><span className="eyebrow">Level {c.level} · {c.rankTitle}</span><h2>{c.codename}</h2><p>{c.totalPoints} total points</p><div className="life-xp"><i style={{ width: `${Math.min(100, Number(c.xp || 0) / Math.max(1, Number(hud?.character?.xpToNext || 100)) * 100)}%` }} /></div><small>{c.xp} / {hud?.character?.xpToNext || 100} XP</small></div>
      {!c.portraitUrl && <Link className="button" href="/settings/cast">Upload a photo</Link>}
    </section>
    <div className="character-dashboard-grid">
      <GlassCard className="life-card"><h2>Domain stats</h2>{domains.length ? <div className="character-domain-stats">{domains.map(([domain, points]) => <div className="character-domain-row" key={domain}><span>{domain}</span><div className="life-xp"><i style={{ width: `${Math.max(4, Number(points) / maxPoints * 100)}%` }} /></div><b>{points}</b></div>)}</div> : <p className="muted">Complete a mission to reveal your domain stats.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Streaks today</h2><strong className="character-big-stat">{done}/{Array.isArray(habits) ? habits.length : 0}</strong><p className="muted">Habits completed today</p><Link className="text-link" href="/habits">Open habits →</Link></GlassCard>
      <GlassCard className="life-card"><h2>Badges</h2>{data.badges?.length ? <div className="character-badge-list">{data.badges.map((badge: any) => <span className="status" key={badge.badgeId}>{badge.name || badge.badgeId}</span>)}</div> : <p className="muted">No badges yet. Verified missions unlock them.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Rivals</h2>{rivalRows.length ? rivalRows.map((r: any) => <div className="character-rival-row" key={r.rivalKey}><img src={r.person?.portraitUrl || "/cast/oldself-face.jpg"} alt="" /><span>{r.person?.name || r.rivalKey}</span><b>{r.points} pts</b></div>) : <p className="muted">Rivals appear when the world starts moving.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Safehouse</h2><p>{c.propertyId || "No property tracked yet"}</p><small className="muted">The next safehouse unlocks as your rank grows.</small></GlassCard>
    </div>
  </div></FactoryShell>;
}

export function CastPage() {
  const { data: cast } = useSWR("/api/lifesium/cast", getJson);
  const { data: profile } = useSWR("/api/lifesium/character", getJson);
  const rows = Array.isArray(cast) ? cast : [];
  const level = Number(profile?.character?.level || 1);
  return <FactoryShell><div className="lifesium-page cast-page"><SectionHeader title="Cast" />
    <p className="muted">The people and forces shaping your world.</p>
    <div className="life-cast-grid">{rows.map((person: any) => { const locked = person.unlockLevel > level; return <Link className={`cast-tile life-card ${locked ? "is-locked" : ""}`} href={`/cast/${person.key}`} key={person.key} aria-label={`Open ${person.name}`}><div className="cast-tile-art">{person.portraitUrl ? <img src={person.portraitUrl} alt="" /> : <span className="character-silhouette" />}</div><div className="cast-tile-info"><small>{person.circle} · {person.domain}</small><h2>{person.name}</h2><p>{locked ? `Unlocks at level ${person.unlockLevel}` : person.title}</p></div></Link>; })}</div>
    {!rows.length && <GlassCard className="life-card"><p className="muted">Cast members appear here when they are available.</p></GlassCard>}
  </div></FactoryShell>;
}

export function MissionsPage() { const [missions,setMissions]=useState<any[]>([]); const enqueue=useGtaOverlayStore((state)=>state.enqueue); const refresh=()=>getJson('/api/lifesium/missions').then(setMissions); useEffect(()=>{void refresh()},[]); async function action(id:string,action:string){const mission=missions.find((item)=>item.id===id); const response=await fetch(`/api/lifesium/missions/${id}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({action})}); if(response.ok&&action==='accept'&&mission){enqueue({scene:'mission_start',kicker:mission.giverKey,title:mission.title,subtitle:String(mission.brief||'').split(/[.!?]/)[0]});} if(response.ok&&action==='complete'&&mission){enqueue({scene:'mission_passed',title:'MISSION PASSED',xp:mission.xpReward,points:mission.pointsReward,verified:true});} refresh()} return <FactoryShell><div className="lifesium-page"><SectionHeader title="Missions" action={<Link className="button primary" href="/today">The Call</Link>} /><div className="life-mission-list">{missions.length===0&&<Card><p className="muted">No missions yet. The Director will bring the first call here.</p></Card>}{missions.map(m=><Card key={m.id}><div className="mission-head"><div><p className="eyebrow">{m.giverKey} · {m.domain}</p><h2>{m.title}</h2></div><span className={`status ${m.status}`}>{m.status}</span></div><p>{m.brief}</p><small className="muted">Proof: {m.proof} · {m.xpReward} XP</small><div className="life-actions">{m.status==='proposed'&&<button className="button primary" onClick={()=>action(m.id,'accept')}>Accept</button>}{m.status==='proposed'&&<button className="button" onClick={()=>action(m.id,'decline')}>Decline</button>}{m.status==='active'&&<button className="button primary" onClick={()=>action(m.id,'complete')}>Complete with proof</button>}</div></Card>)}</div></div></FactoryShell>; }
export function HabitsPage() { const [habits,setHabits]=useState<any[]>([]); const refresh=()=>getJson('/api/lifesium/habits').then(setHabits); useEffect(()=>{void refresh()},[]); async function log(id:string){await fetch(`/api/lifesium/habits/${id}/log`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({note:'Logged from Habits'})});refresh()} return <FactoryShell><div className="lifesium-page"><SectionHeader title="Habits" /><div className="life-habit-list">{habits.map(h=><Card key={h.id}><div className="mission-head"><div><p className="eyebrow">{h.category} · {h.proof} proof</p><h2>{h.name}</h2></div><span className="status">{h.streak} day streak</span></div><p className="muted">{h.loggedToday?'Logged today':'Ready for today'} · +{h.xpPerCompletion} XP</p><button className="button primary" disabled={h.loggedToday||h.proof==='photo'} onClick={()=>log(h.id)}>{h.loggedToday?'Logged':'Log today'}</button>{h.proof==='photo'&&<Link className="button" href="/captures">Open Capture</Link>}</Card>)}</div></div></FactoryShell>; }
export function CapturesPage() { const [captures,setCaptures]=useState<any[]>([]); const [url,setUrl]=useState(''); const refresh=()=>getJson('/api/lifesium/captures').then(setCaptures); useEffect(()=>{void refresh()},[]); async function capture(){if(!url)return;await fetch('/api/lifesium/captures',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({imageUrl:url,kind:'other',confidence:0})});setUrl('');refresh()} return <FactoryShell><div className="lifesium-page"><SectionHeader title="Captures" action={<label className="button primary capture-input">Capture<input type="file" accept="image/*" capture="environment" onChange={e=>{const f=e.target.files?.[0];if(f)setUrl(URL.createObjectURL(f))}}/></label>} /><Card><p className="muted">Every proof starts here. Add a Cloudinary URL after upload, then apply only the suggestions returned by verification.</p><div className="life-inline-form"><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="Image URL"/><button className="button primary" onClick={capture}>Save capture</button></div></Card><div className="life-capture-grid">{captures.map(c=><Card key={c.id}><img className="capture-image" src={c.imageUrl} alt="Capture proof"/><p className="eyebrow">{c.kind} · confidence {c.confidence}</p><small>{new Date(c.takenAt).toLocaleString()}</small></Card>)}</div></div></FactoryShell>; }



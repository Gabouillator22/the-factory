"use client";
import { NewHabitForm, NewMissionForm } from "./lifesium-create";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import useSWR from "swr";

import { GlassCard } from "./ui";
import { useGtaOverlayStore } from "../lib/gta/overlay-store";
import { CastFace, CastTile } from "./gta/cast-face";

const getJson = (url: string) => fetch(url).then(r => r.json());
function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) { return <div className="page-head"><div><p className="eyebrow">Life</p><h1>{title}</h1></div>{action}</div>; }
function Card({ children }: { children: React.ReactNode }) { return <GlassCard className="life-card">{children}</GlassCard>; }
function MeNavigation() {
  const rows = [
    ["History", "/history"],
    ["Campaigns", "/campaigns"],
    ["Work · Business", "/tasks"],
    ["Body", "/body"],
    ["Settings", "/settings"],
    ["Inbox", "/cast"],
  ];
  return <nav className="lyfe-me-nav" aria-label="Me navigation">
    {rows.map(([label, href]) => <Link key={href} href={href}><span>{label}</span><span aria-hidden="true">›</span></Link>)}
    <button type="button" onClick={() => window.dispatchEvent(new Event("factory:open-navigation"))}><span>All Factory pages</span><span aria-hidden="true">›</span></button>
  </nav>;
}

export function CharacterPage() {
  const { data } = useSWR("/api/lifesium/character", getJson);
  const { data: hud } = useSWR("/api/lifesium/hud", getJson);
  const { data: cast } = useSWR("/api/lifesium/cast", getJson);
  const { data: habits } = useSWR("/api/lifesium/habits", getJson);
  const { data: story } = useSWR("/api/lifesium/story", getJson, { refreshInterval: 30000 });
  const { data: protocol } = useSWR("/api/lifesium/protocol", getJson, { refreshInterval: 30000 });
  if (!data?.character) return <><div className="lifesium-page"><MeNavigation/><SectionHeader title="Character" /><Card>Loading character…</Card></div></>;
  const c = data.character;
  const rankKey = String(c.rankTitle || "rookie").toLowerCase();
  const splash = c.meta?.splashUrls?.[rankKey] || c.meta?.splash_urls?.[rankKey];
  const castRows = Array.isArray(cast) ? cast : [];
  const domains = Object.entries(data.domains || {}) as [string, number][];
  const maxPoints = Math.max(1, ...domains.map(([, value]) => Number(value) || 0));
  const rivalRows = (data.rivals || []).map((r: any) => ({ ...r, person: castRows.find((person: any) => person.key === r.rivalKey) }));
  const done = (Array.isArray(habits) ? habits : []).filter((h: any) => h.loggedToday).length;
  return <><div className="lifesium-page character-page">
    <MeNavigation/>
    <SectionHeader title="Character" />
    <section className="glass life-card character-hero" style={splash ? { backgroundImage: `linear-gradient(rgba(0,0,0,.7),rgba(0,0,0,.86)),url(${splash})` } : undefined}>
      <div className="character-medallion">{c.portraitUrl ? <img src={c.portraitUrl} alt="Your character portrait" /> : <span className="character-silhouette" aria-label="Portrait not uploaded" />}</div>
      <div className="character-hero-copy"><span className="eyebrow">Level {c.level} · {c.rankTitle}</span><h2>{c.codename}</h2><p>{c.totalPoints} total points</p><div className="life-xp"><i style={{ width: `${Math.min(100, Number(c.xp || 0) / Math.max(1, Number(hud?.character?.xpToNext || 100)) * 100)}%` }} /></div><small>{c.xp} / {hud?.character?.xpToNext || 100} XP</small></div>
      {!c.portraitUrl && <Link className="button" href="/settings/cast">Upload a photo</Link>}
    </section>
    <div className="character-dashboard-grid">
      <GlassCard className="life-card"><h2>Domain stats</h2>{domains.length ? <div className="character-domain-stats">{domains.map(([domain, points]) => <div className="character-domain-row" key={domain}><span>{domain}</span><div className="life-xp"><i style={{ width: `${Math.max(4, Number(points) / maxPoints * 100)}%` }} /></div><b>{points}</b></div>)}</div> : <p className="muted">Complete a mission to reveal your domain stats.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Streaks today</h2><strong className="character-big-stat">{done}/{Array.isArray(habits) ? habits.length : 0}</strong><p className="muted">Habits completed today</p><Link className="text-link" href="/habits">Open habits →</Link></GlassCard>
      <GlassCard className="life-card"><div className="section-head"><h2>Story · Chapter {story?.chapter || 1}</h2><Link className="text-link" href="/missions">Story missions</Link></div><p>{story?.rankTitle || c.rankTitle} · {story?.missions?.filter((m: any) => m.status === "completed").length || 0}/{story?.missions?.length || 0} completed</p>{story?.missions?.filter((m: any) => m.status !== "completed").slice(0, 3).map((mission: any) => <div className="character-rival-row" key={mission.id}><CastFace keyName={mission.giverKey} size={44}/><span>{mission.titleSeed}</span><small className="muted">{mission.status}</small></div>)}{!story?.missions?.length && <p className="muted">Story missions unlock as your rank grows.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Morning protocol</h2><strong className="character-big-stat">{protocol?.total || 0} days</strong><p className="muted">{protocol?.complete ? "Today's protocol complete" : "Mirror · bed · scale · first light · workspace before 10:00"}</p><Link className="text-link" href="/habits">Open today's habits</Link></GlassCard>
      <GlassCard className="life-card"><h2>Badges</h2>{data.badges?.length ? <div className="character-badge-list">{data.badges.map((badge: any) => <span className="status" key={badge.badgeId}>{badge.name || badge.badgeId}</span>)}</div> : <p className="muted">No badges yet. Verified missions unlock them.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Rivals</h2>{rivalRows.length ? rivalRows.map((r: any) => <div className="character-rival-row" key={r.rivalKey}><CastFace keyName={r.rivalKey} size={44}/><span>{r.person?.name || r.rivalKey}</span><b>{r.points} pts</b></div>) : <p className="muted">Rivals appear when the world starts moving.</p>}</GlassCard>
      <GlassCard className="life-card"><h2>Safehouse</h2><p>{c.propertyId || "No property tracked yet"}</p><small className="muted">The next safehouse unlocks as your rank grows.</small></GlassCard>
    </div>
  </div></>;
}

export function CastPage() {
  const { data: cast } = useSWR("/api/lifesium/cast", getJson);
  const { data: profile } = useSWR("/api/lifesium/character", getJson);
  const { data: messages } = useSWR("/api/lifesium/chatter", getJson, { refreshInterval: 30000, keepPreviousData: true });
  const rows = Array.isArray(cast) ? cast : [];
  const messageRows = Array.isArray(messages) ? messages : [];
  const level = Number(profile?.character?.level || 1);
  return <><div className="lifesium-page cast-page"><SectionHeader title="Cast" />
    <div className="cast-messages-head"><div><p className="eyebrow">BOARD MESSAGES</p><h2>Messages from your world</h2><p className="muted">Daily check-ins arrive here as the day unfolds.</p></div><Link className="button primary" href="/alfred"><CastFace keyName="alfred" size={30} alt="Alfred"/> Message Alfred</Link></div>
    <div className="cast-message-list">{messageRows.map((message: any) => <Link className="cast-message-row" href={message.speakerKey === "alfred" ? "/alfred" : `/cast/${message.speakerKey}`} key={message.id}><CastFace keyName={message.speakerKey} size={48} alt={message.speaker?.name || message.speakerKey}/><div><div className="cast-message-meta"><strong>{message.speaker?.name || message.speakerKey}</strong><time>{new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(message.scheduledAt))}</time></div><p>{message.line}</p></div><span aria-hidden="true">›</span></Link>)}{!messageRows.length && <GlassCard className="life-card cast-message-empty"><CastFace keyName="alfred" size={48} alt="Alfred"/><p>No messages yet. Alfred will check in during the day.</p></GlassCard>}</div>
    <p className="muted">Your crew and rivals.</p>
    <div className="life-cast-grid">{rows.map((person: any) => { const locked = person.unlockLevel > level; return <Link className={`cast-tile life-card ${locked ? "is-locked" : ""}`} href={`/cast/${person.key}`} key={person.key} aria-label={`Open ${person.name}`}><CastTile keyName={person.key} name={person.name} subtitle={locked ? `Unlocks at level ${person.unlockLevel}` : person.title} className="life-cast-tile-content"/><small className="life-cast-tile-domain">{person.circle} · {person.domain}</small></Link>; })}</div>
    {!rows.length && <GlassCard className="life-card"><p className="muted">Cast members appear here when they are available.</p></GlassCard>}
  </div></>;
}

function StoryMissions() {
  const { data, mutate } = useSWR("/api/lifesium/story", getJson, { refreshInterval: 30000 });
  const { data: captures } = useSWR("/api/lifesium/captures", getJson);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  async function submit(key: string, payload: Record<string, unknown>) {
    setBusy(key);
    await fetch(`/api/lifesium/story/${key}/proof`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    setBusy(null); await mutate();
  }
  return <section className="life-story-section">
    <div className="section-head"><div><p className="eyebrow">CHAPTER {data?.chapter || 1} · {data?.rankTitle || "Rookie"}</p><h2>Story missions</h2></div><span className="mono">{data?.missions?.filter((mission: any) => mission.status === "completed").length || 0}/{data?.missions?.length || 0}</span></div>
    <div className="life-story-list">
      {(data?.missions || []).map((mission: any) => {
        const rule = mission.completesWhen || {};
        const manual = rule.manual_note === true;
        const measurable = rule.body_metric === true || typeof rule.goal_metric === "string";
        const photoProof = typeof rule.two_photos_gap_hours === "number";
        const photoRows = Array.isArray(captures) ? captures : [];
        return <Card key={mission.id}>
          <div className="mission-head"><CastFace keyName={mission.giverKey} size={44}/><div><h3 className="gta-display-title">{mission.titleSeed}</h3><p className="muted">{mission.description}</p></div><span className={`status ${mission.status}`}>{mission.status}</span></div>
          {mission.progress && <div className="story-progress"><div className="life-xp"><i style={{ width: `${Math.max(2, mission.progress.ratio * 100)}%` }}/></div><span className="mono">{mission.key === "story_first_1k" ? `€${(mission.progress.current / 100).toLocaleString()} / €${(mission.progress.target / 100).toLocaleString()}` : `${mission.progress.current} / ${mission.progress.target}`}</span></div>}
          <small className="mono">+{mission.xp} XP · +{mission.points} points</small>
          {mission.status === "available" && (manual || measurable || photoProof) && <div className="life-actions">
            {manual ? <><label className="life-story-proof-label">Completion note<textarea value={notes[mission.key] || ""} onChange={(event) => setNotes((current) => ({ ...current, [mission.key]: event.target.value }))} placeholder="What did you remove, and why?" /></label><button className="button primary" disabled={busy === mission.key} onClick={() => void submit(mission.key, { note: notes[mission.key] || "" })}>{busy === mission.key ? "Checking…" : "Submit proof"}</button></> : measurable ? <><label className="life-story-proof-label">{rule.goal_metric === "body_fat_pct" ? "Body fat %" : rule.goal_metric === "total_balance_cents" ? "Savings in cents" : "Weight in kg"}<input type="number" min="0" step="any" value={notes[mission.key] || ""} onChange={(event) => setNotes((current) => ({ ...current, [mission.key]: event.target.value }))}/></label><button className="button primary" disabled={busy === mission.key} onClick={() => void submit(mission.key, { value: notes[mission.key] })}>{busy === mission.key ? "Checking…" : "Check against goal"}</button></> : <><label className="life-story-proof-label">Start photo<select onChange={(event) => setNotes((current) => ({ ...current, [`${mission.key}:start`]: event.target.value }))}><option value="">Choose capture</option>{photoRows.map((photo: any) => <option key={photo.id} value={photo.id}>{new Date(photo.takenAt).toLocaleString()}</option>)}</select></label><label className="life-story-proof-label">End photo<select onChange={(event) => setNotes((current) => ({ ...current, [`${mission.key}:end`]: event.target.value }))}><option value="">Choose capture</option>{photoRows.map((photo: any) => <option key={photo.id} value={photo.id}>{new Date(photo.takenAt).toLocaleString()}</option>)}</select></label><button className="button primary" disabled={busy === mission.key} onClick={() => void submit(mission.key, { captureStartId: notes[`${mission.key}:start`], captureEndId: notes[`${mission.key}:end`] })}>{busy === mission.key ? "Checking…" : "Verify photo times"}</button></>}
          </div>}
        </Card>;
      })}
      {!data?.missions?.length && <Card><p className="muted">Story missions will appear here as your level unlocks each chapter.</p></Card>}
    </div>
  </section>;
}

export function MissionsPage() {
  const [missions, setMissions] = useState<any[]>([]);
  const { data: challengeTemplates } = useSWR("/api/lifesium/challenges", getJson);
  const [dispatching, setDispatching] = useState<string | null>(null);
  const enqueue = useGtaOverlayStore((state) => state.enqueue);
  const refresh = () => getJson("/api/lifesium/missions").then(setMissions);
  useEffect(() => { void refresh(); }, []);
  async function action(id: string, actionName: string) {
    const mission = missions.find((item) => item.id === id);
    const proofNote = actionName === "complete" ? window.prompt(`What proof did you capture for “${mission?.title || "this mission"}”?`) : null;
    if (actionName === "complete" && !proofNote?.trim()) return;
    const response = await fetch(`/api/lifesium/missions/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: actionName, proofNote }) });
    if (response.ok && actionName === "accept" && mission) enqueue({ scene: "mission_start", kicker: mission.giverKey, title: mission.title, subtitle: String(mission.brief || "").split(/[.!?]/)[0] });
    if (response.ok && actionName === "accept" && mission) window.setTimeout(() => window.dispatchEvent(new CustomEvent("factory:open-capture", { detail: { missionId: id, phase: "start", title: `Start: ${mission.title}` } })), 2300);
    if (response.ok && actionName === "complete" && mission) enqueue({ scene: "mission_passed", title: "MISSION PASSED", xp: mission.xpReward, points: mission.pointsReward, verified: true });
    await refresh();
  }
  async function dispatchChallenge(key: string) {
    setDispatching(key);
    const response = await fetch("/api/lifesium/challenges", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    setDispatching(null);
    if (response.ok) await refresh();
  }
  return <><div className="lifesium-page"><SectionHeader title="Missions" action={<Link className="button primary" href="/today">The Call</Link>} />
    <NewMissionForm onCreated={() => void refresh()} /><p className="muted">Daily operations build the habits. Main missions move the season. Every win is replayable; missed days never erase your progress.</p>
    <details className="life-challenge-deck"><summary>Launch a side activity · build long-term progress</summary><div className="life-challenge-grid">{(Array.isArray(challengeTemplates) ? challengeTemplates : []).filter((challenge: any) => ["progress_strength_session", "progress_deep_work_block", "progress_bike_trip", "progress_pool_win", "progress_cold_plunge"].includes(challenge.key)).map((challenge: any) => <article className="life-challenge-card" key={challenge.key}>{challenge.imageUrl && <Image src={challenge.imageUrl} alt="" width={960} height={640} sizes="(max-width: 640px) calc(100vw - 64px), 320px"/>}<p className="eyebrow">{challenge.domain} · +{challenge.xp} XP</p><h3>{challenge.title}</h3><p>{challenge.description}</p><button className="button" type="button" disabled={dispatching === challenge.key} onClick={() => void dispatchChallenge(challenge.key)}>{dispatching === challenge.key ? "Launching…" : "Add mission"}</button></article>)}</div></details>
    <div className="life-mission-list">{missions.length === 0 && <Card><p className="muted">No missions yet. The Director will bring the first call here.</p></Card>}
      {missions.map((m) => <Card key={m.id}>
        {m.imageUrl && <Image className="life-mission-art" src={m.imageUrl} alt="" width={960} height={640} sizes="(max-width: 640px) calc(100vw - 64px), 520px" />}
        <div className="mission-head"><CastFace keyName={m.giverKey} size={52}/><div><p className="eyebrow">{m.source === "campaign" ? "MAIN MISSION" : m.type} · {m.domain}</p><h2>{m.title}</h2></div><span className={`status ${m.status}`}>{m.status}</span></div>
        <p>{m.brief}</p><small className="muted">Proof: {m.proof} · {m.xpReward} XP</small>
        {m.location && <p className="muted">Map location: {m.location.label || "Phuket"}</p>}
        <div className="life-actions">{m.status === "proposed" && <button className="button primary" onClick={() => void action(m.id, "accept")}>Accept</button>}{m.status === "proposed" && <button className="button" onClick={() => void action(m.id, "decline")}>Decline</button>}{m.status === "active" && <button className="button primary" onClick={() => window.dispatchEvent(new CustomEvent("factory:open-capture", { detail: { missionId: m.id, phase: "start", title: `Start: ${m.title}` } }))}>Start photo</button>}{m.status === "active" && <button className="button primary" onClick={() => window.dispatchEvent(new CustomEvent("factory:open-capture", { detail: { missionId: m.id, phase: "proof", title: `Finish: ${m.title}` } }))}>Finish with photo</button>}{m.status === "active" && <button className="button" onClick={() => void action(m.id, "complete")}>Finish with a note (half XP)</button>}{m.location && <Link className="button" href="/map">Open on map</Link>}</div>
      </Card>)}
    </div><StoryMissions/></div></>;
}
export function HabitsPage() { const [habits,setHabits]=useState<any[]>([]); const refresh=()=>getJson('/api/lifesium/habits').then(setHabits); useEffect(()=>{void refresh()},[]); async function log(id:string){await fetch(`/api/lifesium/habits/${id}/log`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({note:'Logged from Habits'})});refresh()} return <><div className="lifesium-page"><SectionHeader title="Habits" /><NewHabitForm onCreated={refresh} /><div className="life-habit-list">{habits.map(h=><Card key={h.id}><div className="mission-head"><div><p className="eyebrow">{h.category} · {h.proof} proof</p><h2>{h.name}</h2></div><span className="status">{h.streak} day streak</span></div><p className="muted">{h.loggedToday?'Logged today':'Ready for today'} · +{h.xpPerCompletion} XP</p><button className="button primary" disabled={h.loggedToday} onClick={()=>h.proof==='photo'?window.dispatchEvent(new CustomEvent('factory:open-capture',{detail:{habitId:h.id,kind:h.category==='nutrition'?'meal':undefined,title:h.name}})):log(h.id)}>{h.loggedToday?'Logged':h.proof==='photo'?'Take photo':'Log today'}</button></Card>)}</div></div></>; }
export function CapturesPage() { const [captures,setCaptures]=useState<any[]>([]); const [url,setUrl]=useState(''); const refresh=()=>getJson('/api/lifesium/captures').then(setCaptures); useEffect(()=>{void refresh()},[]); async function capture(){if(!url)return;await fetch('/api/lifesium/captures',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({imageUrl:url,kind:'other',confidence:0})});setUrl('');refresh()} return <><div className="lifesium-page"><SectionHeader title="Captures" action={<button className="button primary" type="button" onClick={()=>window.dispatchEvent(new CustomEvent("factory:open-capture"))}>Capture</button>} /><Card><p className="muted">Every proof starts here. Add a Cloudinary URL after upload, then apply only the suggestions returned by verification.</p><div className="life-inline-form"><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="Image URL"/><button className="button primary" onClick={capture}>Save capture</button></div></Card><div className="life-capture-grid">{captures.map(c=><Card key={c.id}><img className="capture-image" src={c.imageUrl} alt="Capture proof"/><p className="eyebrow">{c.kind} · confidence {c.confidence}</p><small>{new Date(c.takenAt).toLocaleString()}</small></Card>)}</div></div></>; }

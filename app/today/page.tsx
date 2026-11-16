"use client";
import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FactoryShell } from "../../components/factory-shell";
import { GlassCard } from "../../components/ui";
import { CalendarView, type CalendarItem } from "../../components/calendar-view";
import { ChartTooltip } from "../../components/chart-tooltip";
import { Radio } from "../../components/gta/radio";
import { RadarWidget } from "../../components/gta/radar";
import { NotificationStack } from "../../components/gta/notification-stack";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
const dayKey = (date: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
const face = (url?: string | null) => url?.startsWith("/cast/") ? url.replace(/\.jpg$/, "-face.jpg") : url || undefined;

export default function Page() {
  const [error, setError] = useState("");
  const today = dayKey(new Date());
  const start = new Date(`${today}T00:00:00+07:00`);
  const end = new Date(start.getTime() + 7 * 86_400_000);
  const { data: proposed, mutate: refreshMissions } = useSWR("/api/lifesium/missions?status=proposed", fetcher);
  const { data: cast } = useSWR("/api/lifesium/cast", fetcher);
  const { data: hud } = useSWR("/api/lifesium/hud", fetcher);
  const { data: habits } = useSWR("/api/lifesium/habits", fetcher);
  const { data: business } = useSWR("/api/business", fetcher);
  const { data: calendar } = useSWR(`/api/business/calendar?from=${encodeURIComponent(start.toISOString())}&to=${encodeURIComponent(end.toISOString())}`, fetcher);
  const { data: rivals } = useSWR("/api/lifesium/rivals", fetcher);
  const { data: activity } = useSWR("/api/lifesium/activity?days=30", fetcher, { refreshInterval: 30000, keepPreviousData: true });
  const { data: content } = useSWR("/api/content/week", fetcher);
  const people = Array.isArray(cast) ? cast : [];
  const calls = (Array.isArray(proposed) ? proposed : []).filter((mission: any) => dayKey(mission.createdAt) === today).slice(0, 3);
  const allHabits = Array.isArray(habits) ? habits : [];
  const businessKpis = business?.kpis || {};
  const workBars = [{ name: "Tasks", value: businessKpis.overdueTasks || 0, fill: "var(--chart-leads)" }, { name: "Calls", value: business?.events?.length || 0, fill: "var(--chart-calls)" }, { name: "Alerts", value: businessKpis.alerts || 0, fill: "var(--chart-rdv)" }];
  const contentBars = [{ name: "Planned", value: content?.planned || 0, fill: "var(--chart-leads)" }, { name: "Published", value: content?.published || 0, fill: "var(--chart-calls)" }];
  const xpByDay = (Array.isArray(activity) ? activity : []).reduce((days: Record<string, number>, event: any) => { const key = dayKey(event.createdAt); days[key] = (days[key] || 0) + (event.xpDelta || 0); return days; }, {});
  const xpChart = Array.from({ length: 30 }, (_, index) => { const date = new Date(start.getTime() - (29 - index) * 86400000); const key = dayKey(date); return { day: new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" }).format(date), xp: xpByDay[key] || 0 }; });
  const weekActivity = (Array.isArray(activity) ? activity : []).filter((event: any) => new Date(event.createdAt).getTime() >= Date.now() - 7 * 86400000);
  const domainPoints = weekActivity.reduce((domains: Record<string, number>, event: any) => { domains[event.domain] = (domains[event.domain] || 0) + (event.pointsDelta || 0); return domains; }, {});
  const domainChart = ["health", "business", "content", "discipline", "social", "learning"].map((domain) => ({ domain, score: domainPoints[domain] || 0 }));
  async function missionAction(id: string, action: "accept" | "decline") {
    setError("");
    const response = await fetch(`/api/lifesium/missions/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    if (response.ok) refreshMissions(); else setError("Mission could not be updated. Try again.");
  }
  return <FactoryShell><div className="today-dashboard"><RadarWidget/><NotificationStack/>
    <div className="page-head"><div><p className="eyebrow">Lifesium · Business OS</p><h1>Today</h1><p className="muted">Your life, work and next moves.</p></div><Link className="button" href="/agenda">Open calendar</Link></div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="gta-live-graphs" aria-label="Living stats">
      <GlassCard className="life-card gta-live-chart"><div className="section-head"><div><p className="eyebrow">PROGRESSION</p><h2>XP · 30 days</h2></div><span className="gta-chart-value">{xpChart.reduce((sum, day) => sum + day.xp, 0)} XP</span></div><ResponsiveContainer width="100%" height={166}><AreaChart data={xpChart} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}><defs><linearGradient id="xpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--g-vice-pink)" stopOpacity={0.38}/><stop offset="100%" stopColor="var(--g-vice-pink)" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)"/><XAxis dataKey="day" interval={6} tick={{ fill: "var(--chart-text)", fontSize: 9 }} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{ fill: "var(--chart-text)", fontSize: 9 }} axisLine={false} tickLine={false}/><Tooltip content={<ChartTooltip/>}/><Area type="monotone" dataKey="xp" name="XP" stroke="var(--g-vice-pink)" fill="url(#xpFill)" strokeWidth={2} isAnimationActive/></AreaChart></ResponsiveContainer></GlassCard>
      <GlassCard className="life-card gta-live-chart"><div className="section-head"><div><p className="eyebrow">DOMAIN BALANCE</p><h2>Week by domain</h2></div><span className="gta-chart-value">7 DAYS</span></div><ResponsiveContainer width="100%" height={166}><RadarChart data={domainChart}><PolarGrid stroke="var(--chart-grid)"/><PolarAngleAxis dataKey="domain" tick={{ fill: "var(--chart-text)", fontSize: 9 }}/><Radar dataKey="score" name="Points" stroke="var(--g-vice-cyan)" fill="var(--g-vice-cyan)" fillOpacity={0.3} isAnimationActive/></RadarChart></ResponsiveContainer></GlassCard>
      <GlassCard className="life-card gta-live-chart"><div className="section-head"><div><p className="eyebrow">CASH FLOW</p><h2>Cash · 90 days</h2></div><Link href="/finance" className="text-link">Finance</Link></div><div className="gta-chart-empty"><span>Cash history isn’t tracked yet.</span><small>Add a finance account to start the ledger.</small></div></GlassCard>
    </section>
    <div className="today-grid">
      <GlassCard className="life-card today-call"><div className="section-head"><div><p className="eyebrow">The Call</p><h2>Today’s missions</h2></div><Link href="/missions" className="text-link">All missions →</Link></div>{calls.length ? calls.map((mission: any) => { const giver = people.find((person: any) => person.key === mission.giverKey); return <div className="today-mission" key={mission.id}><div className="today-mission-avatar">{giver?.portraitUrl ? <img src={face(giver.portraitUrl)} alt="" /> : <span className="character-silhouette" />}</div><div className="today-mission-copy"><small>{giver?.name || mission.giverKey}</small><h3>{mission.title}</h3><p>{mission.brief}</p></div><div className="today-mission-actions"><button className="button primary button-sm" onClick={() => missionAction(mission.id, "accept")}>Accept</button><button className="button button-sm" onClick={() => missionAction(mission.id, "decline")}>Decline</button></div></div>; }) : <p className="muted">No new calls today. Check active missions for your next move.</p>}</GlassCard>
      <GlassCard className="life-card today-character"><div className="section-head"><h2>Character</h2><Link href="/character" className="text-link">Profile →</Link></div><div className="today-character-main"><div className="today-character-avatar">{hud?.character?.portraitUrl ? <img src={hud.character.portraitUrl} alt="" /> : <span className="character-silhouette" />}</div><div><strong>{hud?.character?.codename || "Gabriel"}</strong><small>Level {hud?.character?.level || 1} · {hud?.character?.rankTitle || "Rookie"}</small></div></div><div className="life-xp"><i style={{ width: `${Math.min(100, (hud?.character?.xp || 0) / Math.max(1, hud?.character?.xpToNext || 100) * 100)}%` }} /></div><div className="today-character-meta"><span>{hud?.character?.xp || 0}/{hud?.character?.xpToNext || 100} XP</span><span>Heat {hud?.heat || 0}/5</span><span>Cash {hud?.cash == null ? "—" : money(hud.cash)}</span></div></GlassCard>
      <GlassCard className="life-card today-streaks"><div className="section-head"><h2>Streaks today</h2><Link href="/habits" className="text-link">Habits →</Link></div><strong className="today-large-number">{allHabits.filter((habit: any) => habit.loggedToday).length}<small>/{allHabits.length || 8}</small></strong><div className="today-habit-dots">{allHabits.map((habit: any) => <span className={habit.loggedToday ? "is-done" : ""} key={habit.id} title={habit.name} />)}</div><p className="muted">{allHabits.length ? "Habits completed today" : "Habits are loading or have not been set up."}</p><Link href="/captures" className="button button-sm">Capture proof</Link></GlassCard>
      <GlassCard className="today-business"><div className="section-head"><h2>Business today</h2><Link href="/tasks" className="text-link">Tasks →</Link></div><div className="today-business-numbers"><span><b>{businessKpis.overdueTasks || 0}</b> overdue tasks</span><span><b>{business?.events?.length || 0}</b> calls today</span><span><b>{businessKpis.alerts || 0}</b> open alerts</span><span><b>{money(businessKpis.mrrCents || 0)}</b> MRR</span></div><div className="chart-frame today-mini-chart"><ResponsiveContainer width="100%" height={100}><BarChart data={workBars}><XAxis dataKey="name" tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis hide allowDecimals={false} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="value" name="Count" radius={[4, 4, 0, 0]}>{workBars.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div></GlassCard>
      <GlassCard className="life-card today-body-money"><h2>Body &amp; Money</h2><div className="today-empty-metric"><span>Body</span><strong>Not tracked yet</strong><small>Weight and body fat will appear after your first entry.</small></div><div className="today-empty-metric"><span>Money</span><strong>Not tracked yet</strong><small>Balance and target will appear after your first account entry.</small></div></GlassCard>
      <GlassCard className="today-calendar"><div className="section-head"><h2>Next 7 days</h2><Link href="/agenda" className="text-link">Full calendar →</Link></div><CalendarView start={start} days={7} items={Array.isArray(calendar) ? calendar as CalendarItem[] : []} mode="strip" /></GlassCard>
      <GlassCard className="life-card today-rivals"><div className="section-head"><h2>Rivals</h2><Link href="/character" className="text-link">All stats →</Link></div><p className="muted">Your last 7 days: {rivals?.myPoints || 0} points</p>{(rivals?.rivals || []).map((rival: any) => <div className="today-rival" key={rival.key}><div className="today-rival-avatar">{rival.portraitUrl ? <img src={face(rival.portraitUrl)} alt="" /> : <span className="character-silhouette" />}</div><div><strong>{rival.name}</strong><small>{rival.lastTaunt}</small></div><b>{rival.weekPoints}</b></div>)}{!rivals?.rivals?.length && <p className="muted">Rival scores will appear here.</p>}</GlassCard>
      <GlassCard className="life-card today-activity"><h2>Activity · last 30 days</h2>{Array.isArray(activity) && activity.length ? activity.slice(-12).reverse().map((event: any) => <div className="item" key={event.id}><div className="item-body"><strong>{event.reason}</strong><small>{new Date(event.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {event.domain}</small></div><b>+{event.xpDelta} XP</b></div>) : <p className="muted">No XP activity yet. Complete a mission to start the ledger.</p>}</GlassCard>
      <GlassCard className="today-content"><div className="section-head"><h2>Content Factory</h2><Link href="/production" className="text-link">Production →</Link></div><div className="today-business-numbers"><span><b>{content?.planned || 0}</b> planned this week</span><span><b>{content?.published || 0}</b> published this week</span></div><div className="chart-frame today-mini-chart"><ResponsiveContainer width="100%" height={100}><BarChart data={contentBars}><CartesianGrid vertical={false} stroke="var(--chart-grid)" /><XAxis dataKey="name" tick={{ fill: "var(--chart-text)", fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis hide allowDecimals={false} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="value" name="Pieces" radius={[4, 4, 0, 0]}>{contentBars.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div><p className="muted">{content?.latest ? `Last published: ${content.latest.title}` : "Nothing published yet."}</p></GlassCard>
      <GlassCard className="today-radio"><Radio compact/></GlassCard>
    </div>
  </div></FactoryShell>;
}

"use client";
import useSWR from "swr";
import { FactoryShell } from "../../components/factory-shell";
import { GlassCard, Skeleton } from "../../components/ui";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

export default function Page() {
  const { data, mutate } = useSWR("/api/business", fetcher);
  const { data: lifeMissions } = useSWR("/api/lifesium/missions", fetcher);
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  if (data.error) return <FactoryShell><GlassCard><h1>Business OS is not ready</h1><p className="muted">{data.error}</p></GlassCard></FactoryShell>;
  const missions = Array.isArray(lifeMissions) ? lifeMissions : [];
  const workload = [
    { name: "Clients", value: Number(data.kpis.activeClients) || 0, color: "#7143b6" },
    { name: "Tasks", value: Number(data.kpis.overdueTasks) || 0, color: "#a85ac4" },
    { name: "Alerts", value: Number(data.kpis.alerts) || 0, color: "#d05b9d" },
    { name: "Missions", value: missions.filter((m: any) => m.status === "proposed" || m.status === "active").length, color: "#ee9a9e" },
  ];
  const missionMix = [
    { name: "Proposed", value: missions.filter((m: any) => m.status === "proposed").length, color: "#7143b6" },
    { name: "Active", value: missions.filter((m: any) => m.status === "active").length, color: "#d05b9d" },
    { name: "Completed", value: missions.filter((m: any) => m.status === "completed").length, color: "#f0a36c" },
  ];
  return <FactoryShell>
    <section className="vice-overview"><p className="eyebrow">LIFESIUM · BUSINESS OS</p><h1>Own today.</h1><p>Your clients, missions and signals in one place.</p><Link className="button" href="/tasks">Open task board →</Link></section>
    <section className="kpis business-kpis"><GlassCard><span className="eyebrow">MRR CURRENT</span><strong>{money(data.kpis.mrrCents)}</strong></GlassCard><GlassCard><span className="eyebrow">ACTIVE CLIENTS</span><strong>{data.kpis.activeClients}</strong></GlassCard><GlassCard><span className="eyebrow">OVERDUE TASKS</span><strong>{data.kpis.overdueTasks}</strong></GlassCard><GlassCard><span className="eyebrow">OPEN ALERTS</span><strong>{data.kpis.alerts}</strong></GlassCard></section>
    <section className="vice-chart-grid" aria-label="Live dashboard charts">
      <GlassCard className="vice-chart-card"><h2>Operational pulse</h2><p>Live counts from your business and missions</p><div className="vice-chart"><ResponsiveContainer width="100%" height={230}><BarChart data={workload} margin={{ top: 12, right: 12, bottom: 0, left: -24 }}><CartesianGrid vertical={false} stroke="#e8def3" /><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "#675a78", fontSize: 11 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#675a78", fontSize: 11 }} /><Tooltip contentStyle={{ background: "#fff", border: "1px solid #e6dcf5", borderRadius: 10, color: "#251936" }} /><Bar dataKey="value" name="Count" radius={[7, 7, 0, 0]}>{workload.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Bar></BarChart></ResponsiveContainer></div></GlassCard>
      <GlassCard className="vice-chart-card"><h2>Mission mix</h2><p>Current mission status</p>{missionMix.some((item) => item.value > 0) ? <><div className="vice-chart"><ResponsiveContainer width="100%" height={150}><PieChart><Pie data={missionMix} dataKey="value" nameKey="name" innerRadius={46} outerRadius={65} paddingAngle={3} stroke="none">{missionMix.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ background: "#fff", border: "1px solid #e6dcf5", borderRadius: 10, color: "#251936" }} /></PieChart></ResponsiveContainer></div><div className="vice-chart-legend">{missionMix.map((entry) => <span key={entry.name}><i style={{ background: entry.color }} />{entry.name} <b>{entry.value}</b></span>)}</div></> : <div className="vice-chart-empty">Your mission breakdown appears here as missions arrive.</div>}</GlassCard>
    </section>
    <GlassCard><div className="section-head"><div><p className="eyebrow">THE CALL</p><h2>Today’s missions</h2></div><Link className="text-link" href="/missions">Open missions →</Link></div>{(lifeMissions || []).filter((m: any) => m.status === "proposed" || m.status === "active").slice(0, 3).map((mission: any) => <div className="item" key={mission.id}><div className="item-body"><strong>{mission.title}</strong><small>{mission.giverKey} · {mission.brief}</small></div><Link className="button button-sm" href="/missions">Open</Link></div>)}{!(lifeMissions || []).some((m: any) => m.status === "proposed" || m.status === "active") && <p className="muted">No calls waiting. The next mission will appear here.</p>}</GlassCard>
    <div className="dashboard-grid business-dashboard"><GlassCard><div className="section-head"><div><p className="eyebrow">FOCUS</p><h2>Today’s tasks</h2></div><Link className="text-link" href="/tasks">View all →</Link></div>{data.tasks.length ? data.tasks.map((task: any) => <div className="item" key={task.id}><div className="item-body"><strong>{task.title}</strong><small>{task.project?.name || "No project"} · {task.priority}</small></div><button className="button button-sm" onClick={async () => { await fetch(`/api/business/tasks/${task.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "fait" }) }); mutate(); }}>Done</button></div>) : <p className="muted">No tasks need your attention today.</p>}</GlassCard><GlassCard><div className="section-head"><div><p className="eyebrow">AGENDA</p><h2>Today</h2></div><Link className="text-link" href="/agenda">Open agenda →</Link></div>{data.events.length ? data.events.map((event: any) => <div className="item" key={event.id}><div className="item-body"><strong>{event.title}</strong><small>{new Date(event.start).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}{event.client?.name ? ` · ${event.client.name}` : ""}</small></div></div>) : <p className="muted">No events scheduled today.</p>}</GlassCard></div>
    <GlassCard><div className="section-head"><div><p className="eyebrow">ATTENTION</p><h2>Latest alerts</h2></div><Link className="text-link" href="/alerts">View alerts →</Link></div>{data.latestAlerts.length ? data.latestAlerts.map((alert: any) => <div className="item" key={alert.id}><div className="item-body"><strong>{alert.title}</strong><small>{alert.description}</small></div><span className="status">{alert.severity}</span></div>) : <p className="muted">Everything is clear.</p>}</GlassCard>
  </FactoryShell>;
}

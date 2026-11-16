"use client";
import useSWR from "swr";
import { FactoryShell } from "../../components/factory-shell";
import { GlassCard, Skeleton } from "../../components/ui";
import Link from "next/link";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

export default function Page() {
  const { data, mutate } = useSWR("/api/business", fetcher);
  const { data: lifeMissions } = useSWR("/api/lifesium/missions", fetcher);
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  if (data.error) return <FactoryShell><GlassCard><h1>Business OS is not ready</h1><p className="muted">{data.error}</p></GlassCard></FactoryShell>;
  return <FactoryShell>
    <div className="page-head"><div><p className="eyebrow">LIFESIUM · BUSINESS OS</p><h1>Today</h1><p className="muted">A clear view of what deserves your attention today.</p></div><Link className="button primary" href="/tasks">Open task board →</Link></div>
    <GlassCard><div className="section-head"><div><p className="eyebrow">THE CALL</p><h2>Today’s missions</h2></div><Link className="text-link" href="/missions">Open missions →</Link></div>{(lifeMissions || []).filter((m: any) => m.status === "proposed" || m.status === "active").slice(0, 3).map((mission: any) => <div className="item" key={mission.id}><div className="item-body"><strong>{mission.title}</strong><small>{mission.giverKey} · {mission.brief}</small></div><Link className="button button-sm" href="/missions">Open</Link></div>)}{!(lifeMissions || []).some((m: any) => m.status === "proposed" || m.status === "active") && <p className="muted">No calls waiting. The next mission will appear here.</p>}</GlassCard>
    <section className="kpis business-kpis"><GlassCard><span className="eyebrow">MRR CURRENT</span><strong>{money(data.kpis.mrrCents)}</strong></GlassCard><GlassCard><span className="eyebrow">ACTIVE CLIENTS</span><strong>{data.kpis.activeClients}</strong></GlassCard><GlassCard><span className="eyebrow">OVERDUE TASKS</span><strong>{data.kpis.overdueTasks}</strong></GlassCard><GlassCard><span className="eyebrow">OPEN ALERTS</span><strong>{data.kpis.alerts}</strong></GlassCard></section>
    <div className="dashboard-grid business-dashboard"><GlassCard><div className="section-head"><div><p className="eyebrow">FOCUS</p><h2>Today’s tasks</h2></div><Link className="text-link" href="/tasks">View all →</Link></div>{data.tasks.length ? data.tasks.map((task: any) => <div className="item" key={task.id}><div className="item-body"><strong>{task.title}</strong><small>{task.project?.name || "No project"} · {task.priority}</small></div><button className="button button-sm" onClick={async () => { await fetch(`/api/business/tasks/${task.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "fait" }) }); mutate(); }}>Done</button></div>) : <p className="muted">No tasks need your attention today.</p>}</GlassCard><GlassCard><div className="section-head"><div><p className="eyebrow">AGENDA</p><h2>Today</h2></div><Link className="text-link" href="/agenda">Open agenda →</Link></div>{data.events.length ? data.events.map((event: any) => <div className="item" key={event.id}><div className="item-body"><strong>{event.title}</strong><small>{new Date(event.start).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}{event.client?.name ? ` · ${event.client.name}` : ""}</small></div></div>) : <p className="muted">No events scheduled today.</p>}</GlassCard></div>
    <GlassCard><div className="section-head"><div><p className="eyebrow">ATTENTION</p><h2>Latest alerts</h2></div><Link className="text-link" href="/alerts">View alerts →</Link></div>{data.latestAlerts.length ? data.latestAlerts.map((alert: any) => <div className="item" key={alert.id}><div className="item-body"><strong>{alert.title}</strong><small>{alert.description}</small></div><span className="status">{alert.severity}</span></div>) : <p className="muted">Everything is clear.</p>}</GlassCard>
  </FactoryShell>;
}

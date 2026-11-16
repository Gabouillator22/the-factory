"use client";
import useSWR from "swr";
import Link from "next/link";
import { FactoryShell } from "../../components/factory-shell";
import { GlassCard, Skeleton } from "../../components/ui";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

export default function Page() {
  const { data } = useSWR("/api/business", fetcher);
  const { data: missions } = useSWR("/api/lifesium/missions", fetcher);
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  return <FactoryShell>
    <div className="page-head"><div><p className="eyebrow">Life · Business OS</p><h1>Today</h1><p className="muted">Your next actions and current signals.</p></div></div>
    <GlassCard className="life-card"><div className="section-head"><h2>The Call</h2><Link className="text-link" href="/missions">All missions →</Link></div>{(Array.isArray(missions) ? missions : []).filter((mission: any) => mission.status === "proposed").slice(0, 3).map((mission: any) => <div className="item" key={mission.id}><strong>{mission.title}</strong><Link className="button button-sm" href="/missions">Open</Link></div>)}</GlassCard>
    <section className="kpis business-kpis"><GlassCard><span className="eyebrow">MRR current</span><strong>{money(data.kpis?.mrrCents || 0)}</strong></GlassCard><GlassCard><span className="eyebrow">Active clients</span><strong>{data.kpis?.activeClients || 0}</strong></GlassCard><GlassCard><span className="eyebrow">Overdue tasks</span><strong>{data.kpis?.overdueTasks || 0}</strong></GlassCard><GlassCard><span className="eyebrow">Open alerts</span><strong>{data.kpis?.alerts || 0}</strong></GlassCard></section>
  </FactoryShell>;
}

"use client";
import useSWR from "swr";
import { FactoryShell } from "../../../components/factory-shell";
import { GlassCard, Skeleton } from "../../../components/ui";
const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function Page({ params }: { params: { id: string } }) {
  const { data } = useSWR(`/api/business/clients/${params.id}`, fetcher);
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  return <FactoryShell><div className="page-head"><div><p className="eyebrow">CLIENT</p><h1>{data.name}</h1><p className="muted">{data.status} · {new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }).format(data.mrrCents / 100)} MRR</p></div></div><div className="dashboard-grid"><GlassCard><p className="eyebrow">PROJECTS</p>{data.projects?.map((project: any) => <div className="item" key={project.id}><div className="item-body"><strong>{project.name}</strong><small>{project.status} · {project.tasks?.length || 0} tasks</small></div></div>) || <p className="muted">No projects yet.</p>}</GlassCard><GlassCard><p className="eyebrow">PAYMENTS</p>{data.payments?.map((payment: any) => <div className="item" key={payment.id}><div className="item-body"><strong>{payment.description}</strong><small>{payment.status} · {payment.amountCents / 100} {payment.currency}</small></div></div>) || <p className="muted">No payments yet.</p>}</GlassCard></div></FactoryShell>;
}

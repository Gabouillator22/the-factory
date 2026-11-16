import { FactoryShell } from "../../components/factory-shell";
import { getPrisma } from "../../lib/prisma";
export const dynamic = "force-dynamic";
const money = (cents: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
export default async function Page() {
  const prisma = getPrisma();
  const now = new Date();
  const since = new Date(+now - 90 * 86400000);
  const [clients, payments] = await Promise.all([
    prisma.bizClient.findMany({ where: { status: "actif" }, orderBy: { mrrCents: "desc" } }),
    prisma.bizPayment.findMany({ where: { OR: [{ dueDate: { gte: since } }, { paidDate: { gte: since } }] }, include: { client: true }, orderBy: { dueDate: "desc" } }),
  ]);
  const mrr = clients.reduce((sum, client) => sum + client.mrrCents, 0);
  const paid = payments.filter((p) => p.status === "paye").reduce((sum, p) => sum + p.amountCents, 0);
  const expected = payments.filter((p) => p.status === "attendu" && p.dueDate >= now).reduce((sum, p) => sum + p.amountCents, 0);
  const late = payments.filter((p) => p.status === "en_retard" || p.status === "attendu" && p.dueDate < now).reduce((sum, p) => sum + p.amountCents, 0);
  const buckets = Array.from({ length: 13 }, (_, i) => { const start = new Date(+since + i * 7 * 86400000); const end = new Date(+start + 7 * 86400000); return { label: start.toLocaleDateString("en", { month: "short", day: "numeric" }), total: payments.filter((p) => p.status === "paye" && p.paidDate && p.paidDate >= start && p.paidDate < end).reduce((sum, p) => sum + p.amountCents, 0) }; });
  const max = Math.max(...buckets.map((b) => b.total), 1);
  return <FactoryShell><div className="lifesium-page"><p className="eyebrow">BUSINESS OS / REVENUE</p><h1 className="gta-title">Revenue</h1><p className="muted">Live numbers from clients and payments</p><div className="revenue-kpis">{[["Monthly recurring", mrr], ["Collected · 90 days", paid], ["Expected", expected], ["Overdue", late]].map(([label, value]) => <div className="life-card" key={String(label)}><p className="eyebrow">{label}</p><strong>{money(Number(value))}</strong></div>)}</div><div className="life-card"><h2>Collected · 90 days</h2>{paid === 0 ? <p className="muted">No paid invoices recorded in this period.</p> : <div className="revenue-chart">{buckets.map((b) => <div key={b.label} title={`${b.label}: ${money(b.total)}`}><span style={{ height: `${Math.max(2, b.total / max * 100)}%` }} /><small>{b.label}</small></div>)}</div>}</div><div className="life-card"><h2>Clients</h2>{clients.length === 0 ? <p className="muted">No active clients yet.</p> : <div className="revenue-rows">{clients.map((client) => <div key={client.id}><span>{client.name}</span><strong>{money(client.mrrCents)} / month</strong></div>)}</div>}</div></div></FactoryShell>;
}

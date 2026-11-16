import { FactoryShell } from "../../components/factory-shell";
import { getPrisma } from "../../lib/prisma";
export const dynamic = "force-dynamic";
export default async function Page() {
  const items = await getPrisma().notification.findMany({ where: { kind: "weekly_bulletin" }, orderBy: { createdAt: "desc" }, take: 20 });
  return <FactoryShell><div className="lifesium-page"><p className="eyebrow">LIFESIUM / THE WEEKLY</p><h1 className="gta-title">The Weekly</h1><p className="muted">The city reports on your week.</p>{items.length === 0 && <div className="life-card"><h2>No bulletin yet</h2><p>The first edition appears after the Sunday report runs.</p></div>}{items.map((item) => { const p = item.payload as Record<string, unknown>; return <article className="life-card weekly-edition" key={item.id}><p className="eyebrow">EDITION {String(p.week || "")}</p><h2 className="gta-title">{String(p.headline || "The city is quiet")}</h2><div className="weekly-columns">{(Array.isArray(p.briefs) ? p.briefs : []).map((brief, index) => <p key={index}>{String(brief)}</p>)}</div><blockquote>{String(p.castQuote || "")}</blockquote><p className="muted">Rival report: {String(p.rivalComplaint || "")}</p></article>; })}</div></FactoryShell>;
}

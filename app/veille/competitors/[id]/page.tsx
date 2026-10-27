import { FactoryShell } from "../../../../components/factory-shell";
import { Breadcrumbs } from "../../../../components/breadcrumbs";
import { getPrisma } from "../../../../lib/prisma";
import { displayCreator, displayTitle } from "../../../../lib/display";
import CreatorIntelligenceActions from "../../../../components/creator-intelligence-actions";
import CreatorContentList from "../../../../components/creator-content-list";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: { id: string } }) {
  const c = await getPrisma().competitor.findUnique({
    where: { id: params.id },
    include: {
      scraped: { orderBy: { views: "desc" }, include: { transcript: true } },
    },
  });
  if (!c)
    return (
      <FactoryShell>
        <div className="empty">
          <h2>Creator not found</h2>
        </div>
      </FactoryShell>
    );
  const views = c.scraped.map((p) => p.views || 0),
    avg = views.length
      ? Math.round(views.reduce((a, b) => a + b, 0) / views.length)
      : 0,
    likes = c.scraped.length
      ? Math.round(
          c.scraped.reduce((a, p) => a + (p.likes || 0), 0) / c.scraped.length,
        )
      : 0,
    best = c.scraped[0];
  return (
    <FactoryShell>
      <Breadcrumbs
        items={[
          { label: "Cockpit", href: "/" },
          { label: "Competitors", href: "/competitors" },
          { label: displayCreator(c) },
        ]}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">CREATOR INTELLIGENCE</p>
          <h1>{displayCreator(c)}</h1>
          <p className="muted">
            {c.handle || "No handle"} · {c.website || "No website"}
          </p>
        </div>
        <CreatorIntelligenceActions competitorId={c.id} />
      </div>
      <div className="kpis creator-kpis">
        {[
          ["Scraped posts", c.scraped.length],
          ["Average views", avg.toLocaleString("en-US")],
          ["Average likes", likes.toLocaleString("en-US")],
          ["Top post", best?.views?.toLocaleString("en-US") || "—"],
          ["Average virality", "—"],
        ].map(([label, value]) => (
          <div className="tremor-metric" key={label as string}>
            <small className="muted">{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="glass-card creator-content-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">CONTENT PRODUCED</p>
            <h2>{displayCreator(c)} content</h2>
            <p className="muted">Content ideas and pieces created from this creator’s source material.</p>
          </div>
        </div>
        <CreatorContentList competitorId={c.id} />
      </section>
      <div className="dashboard-grid">
        <section className="glass-card">
          <p className="eyebrow">SIGNAL</p>
          <h2>Views per post</h2>
          <div className="volume-chart">
            {c.scraped
              .slice()
              .reverse()
              .slice(-30)
              .map((p, i) => (
                <div className="volume-bar" key={p.id}>
                  <i
                    style={{
                      height: `${Math.max(5, ((p.views || 0) / Math.max(...views, 1)) * 100)}%`,
                    }}
                  />
                  <small>{i + 1}</small>
                </div>
              ))}
          </div>
        </section>
        <section className="glass-card">
          <p className="eyebrow">BREAKDOWN</p>
          <h2>Posts by platform</h2>
          {Object.entries(
            c.scraped.reduce((a: any, p: any) => {
              a[p.platform] = (a[p.platform] || 0) + 1;
              return a;
            }, {}),
          ).map(([platform, count]: any) => (
            <div className="format-row" key={platform}>
              <i />
              <span>{platform}</span>
              <b>{count}</b>
            </div>
          ))}
        </section>
      </div>
      <section className="glass-card">
        <div className="section-head">
          <div>
            <p className="eyebrow">ALL POSTS</p>
            <h2>{displayCreator(c)} posts</h2>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Title</th>
                <th>Views</th>
                <th>Likes</th>
                <th>AI</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {c.scraped.map((p) => (
                <tr key={p.id}>
                  <td>{p.platform}</td>
                  <td>
                    <Link href={`/scraped/${p.id}`}>{displayTitle(p)}</Link>
                  </td>
                  <td>{(p.views || 0).toLocaleString("en-US")}</td>
                  <td>{(p.likes || 0).toLocaleString("en-US")}</td>
                  <td>
                    <span className="status">
                      {p.aiAnalyzedAt ? "Analyzed" : "Not analyzed"}
                    </span>
                  </td>
                  <td>
                    {p.url && (
                      <a
                        className="text-link"
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        ↗
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </FactoryShell>
  );
}

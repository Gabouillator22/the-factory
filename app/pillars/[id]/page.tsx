import Link from 'next/link';
import { FactoryShell } from '../../../components/factory-shell';
import { Breadcrumbs } from '../../../components/ui/breadcrumbs';
import { getPrisma } from '../../../lib/prisma';
import PillarActions from '../../../components/pillar-actions';
import PillarCoreCard from '../../../components/pillar-core-card';
import { PlatformRow } from '../../../components/platform-row';
import PillarWaterfallModal from '../../../components/pillar-waterfall-modal';
import PillarEnrichmentCard from '../../../components/pillar-enrichment-card';
import PillarTitleEditor from '../../../components/pillar-title-editor';

export const dynamic = 'force-dynamic';

const platformOrder = ['instagram', 'youtube', 'x', 'tiktok', 'linkedin', 'email'];
const platformLabels: Record<string, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  x: 'X / Twitter',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  email: 'Email',
};

function platformLabel(platform: string) {
  return platformLabels[platform] || platform.charAt(0).toUpperCase() + platform.slice(1);
}

export default async function Page({ params }: { params: { id: string } }) {
  const db: any = getPrisma(); const pillar = await db.pillar.findFirst({ where: { id: params.id, deletedAt: null }, include: { pillarTheme: true, pieces: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } } } });
  if (!pillar) return <FactoryShell><div className="empty"><h2>Pillar not found</h2></div></FactoryShell>;
  const [originScraped, originPiece, stats] = await Promise.all([pillar.originScrapedId ? db.scrapedPost.findUnique({ where: { id: pillar.originScrapedId }, include: { competitor: true } }) : null, pillar.originPieceId ? db.piece.findUnique({ where: { id: pillar.originPieceId }, select: { id: true, title: true, platform: true, format: true } }) : null, db.$queryRaw`SELECT * FROM v_pillar_stats WHERE pillar_id = ${pillar.id}`]);
  const grouped = new Map<string, any[]>();
  for (const piece of pillar.pieces) {
    const platform = String(piece.platform?.[0] || 'email').toLowerCase();
    grouped.set(platform, [...(grouped.get(platform) || []), piece]);
  }
  const platformGroups = [
    ...platformOrder.filter((platform) => grouped.has(platform)),
    ...Array.from(grouped.keys()).filter((platform) => !platformOrder.includes(platform)),
  ];

  return <FactoryShell><Breadcrumbs items={[{ label: 'Ideation', href: '/pillars' }, { label: 'Pillars', href: '/pillars' }, { label: pillar.title }]} /><div className="page-head"><div><p className="eyebrow">PILLAR · {pillar.pillarTheme?.name || 'NO THEME'}</p><PillarTitleEditor id={pillar.id} initialTitle={pillar.title} /><p className="muted">A fixed idea. Production status belongs to its content.</p></div><div className="top-actions"><PillarActions pillarId={pillar.id} /><PillarWaterfallModal pillarId={pillar.id} /></div></div><PillarCoreCard id={pillar.id} values={{ beliefStatement: pillar.beliefStatement, angle: pillar.angle, icpSegment: pillar.icpSegment }} /><PillarEnrichmentCard pillarId={pillar.id} initial={pillar.enrichment || null} initialEnrichedAt={pillar.enrichedAt ? new Date(pillar.enrichedAt).toISOString() : null} /><div className="detail-grid"><div><section className="glass-card"><p className="eyebrow">ORIGIN</p><h2>{originScraped ? 'Scraped post' : originPiece ? 'Content piece' : 'Created from scratch'}</h2>{originScraped ? <><p className="muted">{originScraped.competitor?.name || 'Unknown creator'} · {originScraped.platform}</p><p className="detail-copy">{originScraped.title || originScraped.summary || 'No caption available.'}</p>{originScraped.url && <a className="text-link" href={originScraped.url} target="_blank" rel="noreferrer">Open original ↗</a>}</> : originPiece ? <Link className="text-link" href={`/content/${originPiece.id}`}>{originPiece.title || 'Open source content'} →</Link> : <p className="muted">This pillar was created manually.</p>}</section><section className="glass-card"><p className="eyebrow">SUMMARY</p><div className="pillar-summary-grid"><div><small>Contents</small><strong>{Number(stats[0]?.content_count || 0)}</strong></div><div><small>Published</small><strong>{Number(stats[0]?.published_count || 0)}</strong></div><div><small>Views</small><strong>{Number(stats[0]?.total_views || 0).toLocaleString()}</strong></div></div></section></div><aside className="glass-card pillar-linked-records"><div className="section-head"><div><p className="eyebrow">LINKED CONTENT</p><h2>{pillar.pieces.length} contents</h2></div></div>{platformGroups.map((platform) => { const pieces = grouped.get(platform) || []; return <details className="pillar-platform-group" key={platform}><summary><span className="pillar-platform-heading"><i className="pillar-platform-dot" data-platform={platform} />{platformLabel(platform)}</span><span className="pillar-platform-count">{pieces.length} {pieces.length === 1 ? 'content' : 'contents'}<b aria-hidden="true">+</b></span></summary><div className="pillar-platform-items">{pieces.map((piece: any) => <PlatformRow key={piece.id} piece={piece} />)}</div></details>; })}{!pillar.pieces.length && <p className="muted">No content linked yet. Create the first piece from this pillar.</p>}</aside></div></FactoryShell>;
}

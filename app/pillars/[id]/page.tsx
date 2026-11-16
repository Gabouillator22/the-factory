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
import { ArrowUpRight, ExternalLink } from 'lucide-react';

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

  return <FactoryShell><Breadcrumbs items={[{ label: 'Ideation', href: '/pillars' }, { label: 'Pillars', href: '/pillars' }, { label: pillar.title }]} /><div className="page-head"><div><p className="eyebrow">PILLAR · {pillar.pillarTheme?.name || 'NO THEME'}</p><PillarTitleEditor id={pillar.id} initialTitle={pillar.title} /><p className="muted">A fixed idea. Production status belongs to its content.</p></div><div className="top-actions"><PillarActions pillarId={pillar.id} /><PillarWaterfallModal pillarId={pillar.id} /></div></div><PillarCoreCard id={pillar.id} values={{ beliefStatement: pillar.beliefStatement, angle: pillar.angle, icpSegment: pillar.icpSegment }} /><PillarEnrichmentCard pillarId={pillar.id} initial={pillar.enrichment || null} initialEnrichedAt={pillar.enrichedAt ? new Date(pillar.enrichedAt).toISOString() : null} sourcePieces={pillar.pieces.map(({ id, title, notesText, angle }: any) => ({ id, title, notesText, angle }))} /><div className="detail-grid"><div><section className="glass pillar-origin-section"><p className="eyebrow">ORIGIN</p>{originScraped ? <><Link className="pillar-origin-entity" href={`/research/posts/${originScraped.id}`} aria-label={`Open scraped post: ${originScraped.title || originScraped.summary || 'Untitled source'}`}><span className="pillar-origin-topline"><span className="pillar-origin-kind"><i data-platform={String(originScraped.platform).toLowerCase()} />Scraped source</span><ArrowUpRight size={17} aria-hidden="true" /></span><strong className="pillar-origin-title">{originScraped.title || originScraped.summary || 'Untitled scraped post'}</strong><span className="pillar-origin-meta">{originScraped.competitor?.name || 'Unknown creator'}<span aria-hidden="true">·</span>{platformLabel(String(originScraped.platform).toLowerCase())}</span><span className="pillar-origin-prompt">Open source details <ArrowUpRight size={13} aria-hidden="true" /></span></Link>{originScraped.url && <a className="pillar-origin-original" href={originScraped.url} target="_blank" rel="noreferrer"><ExternalLink size={13} aria-hidden="true" /> Visit original post</a>}</> : originPiece ? <Link className="pillar-origin-entity" href={`/content/${originPiece.id}`}><span className="pillar-origin-topline"><span className="pillar-origin-kind"><i data-platform={String(originPiece.platform).toLowerCase()} />Source content</span><ArrowUpRight size={17} aria-hidden="true" /></span><strong className="pillar-origin-title">{originPiece.title || 'Untitled content'}</strong><span className="pillar-origin-meta">{platformLabel(String(originPiece.platform).toLowerCase())} · {originPiece.format || 'Content piece'}</span><span className="pillar-origin-prompt">Open content page <ArrowUpRight size={13} aria-hidden="true" /></span></Link> : <><h2>Created from scratch</h2><p className="muted">This pillar was created manually.</p></>}</section><section className="glass"><p className="eyebrow">SUMMARY</p><div className="pillar-summary-grid"><div><small>Contents</small><strong>{Number(stats[0]?.content_count || 0)}</strong></div><div><small>Published</small><strong>{Number(stats[0]?.published_count || 0)}</strong></div><div><small>Views</small><strong>{Number(stats[0]?.total_views || 0).toLocaleString()}</strong></div></div></section></div><aside className="glass pillar-linked-records"><div className="section-head"><div><p className="eyebrow">LINKED CONTENT</p><h2>{pillar.pieces.length} contents</h2></div></div>{platformGroups.map((platform) => { const pieces = grouped.get(platform) || []; return <details className="pillar-platform-group" key={platform}><summary><span className="pillar-platform-heading"><i className="pillar-platform-dot" data-platform={platform} />{platformLabel(platform)}</span><span className="pillar-platform-count">{pieces.length} {pieces.length === 1 ? 'content' : 'contents'}<b aria-hidden="true">+</b></span></summary><div className="pillar-platform-items">{pieces.map((piece: any) => <PlatformRow key={piece.id} piece={piece} />)}</div></details>; })}{!pillar.pieces.length && <p className="muted">No content linked yet. Create the first piece from this pillar.</p>}</aside></div></FactoryShell>;
}


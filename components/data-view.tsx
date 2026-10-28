'use client';

import { Select } from './ui/select'; import Link from 'next/link';
import useSWR from 'swr';
import { useState } from 'react';
import { EmptyState, GlassCard, Skeleton } from './ui';
import NewPillarButton from './new-pillar-button';
import { displaySummary } from '../lib/display';

const fetcher = (url: string) => fetch(url).then((response) => response.json());

export function Header({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div className="page-head"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div></div>;
}

export function IdeasView() {
  const { data } = useSWR('/api/ideas', fetcher);
  if (!data) return <Skeleton />;
  const groups = [
    ['Root pillars', data.items.filter((item: any) => !item.parentIdeaId)],
    ['Derivative pillars', data.items.filter((item: any) => Boolean(item.parentIdeaId))],
    ['Unscored pillars', data.items.filter((item: any) => item.score === null)],
  ];
  return <><Header eyebrow="STRATEGIC IDEAS" title="Pillars" /><div className="board">{groups.map(([label, items]: any) => <div className="column" key={label}><div className="column-title">{label}<span>{items.length}</span></div>{items.slice(0, 30).map((item: any) => <Link href={`/pillars/${item.id}`} key={item.id}><GlassCard className="idea"><strong>{item.title}</strong><p>{item.rawText}</p><small>{item.funnel || '—'} {item.score !== null ? `· score ${item.score}` : ''}</small></GlassCard></Link>)}</div>)}</div></>;
}

export function GalleryView() {
  const { data } = useSWR('/api/pieces', fetcher);
  if (!data) return <Skeleton />;
  return <><Header eyebrow="MEDIA LIBRARY" title="Gallery" /><div className="media-grid">{data.items.map((piece: any) => <Link href={`/content/${piece.id}`} className="media glass-card" key={piece.id}><div className="media-placeholder">{piece.thumbnailUrl ? <img src={piece.thumbnailUrl} alt="" /> : <span>NO THUMBNAIL</span>}</div><div><strong>{piece.title || 'Untitled'}</strong><small><span className={`status ${piece.status}`}>{piece.status}</span> · {piece.platform?.join(' · ')}</small><p className="muted">{piece.hookText || 'No hook'}</p></div></Link>)}</div>{!data.items.length && <EmptyState title="Gallery is empty" />}</>;
}

export function PillarsView() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [creator, setCreator] = useState('');
  const [platform, setPlatform] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [funnel, setFunnel] = useState('');
  const [withoutContent, setWithoutContent] = useState(true);
  const { data, isLoading } = useSWR(`/api/pillars?page=${page}&limit=50&q=${encodeURIComponent(query)}&creator=${creator}&platform=${platform}&sourceType=${sourceType}&funnel=${funnel}&withoutContent=${withoutContent ? '1' : '0'}`, fetcher);
  const { data: competitors } = useSWR('/api/competitors', fetcher);
  if (!data || isLoading) return <Skeleton />;
  const displayAngle = (value: any) => typeof value === 'string' && value.trim() && value !== '[object Object]' ? displaySummary(value) : 'No angle defined yet.';
  return <><div className="pillars-heading"><div><Header eyebrow="EDITORIAL STRATEGY" title="Pillars" /><p className="muted">Fixed strategic ideas, sorted by what still needs content.</p></div><NewPillarButton /></div><div className="filter-bar"><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search pillars…" aria-label="Search pillars" /><Select value={creator} onChange={(event) => { setCreator(event.target.value); setPage(1); }}><option value="">All creators</option>{(competitors || []).map((item: any) => <option key={item.id} value={item.id}>{item.name || 'Unknown creator'}</option>)}</Select><Select value={platform} onChange={(event) => { setPlatform(event.target.value); setPage(1); }}><option value="">All platforms</option>{['instagram', 'youtube', 'x', 'linkedin', 'tiktok'].map((item) => <option key={item} value={item}>{item}</option>)}</Select><Select value={sourceType} onChange={(event) => { setSourceType(event.target.value); setPage(1); }}><option value="">All sources</option>{['organic', 'scraped', 'ai', 'transcript', 'voice_memo', 'recycled'].map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</Select><Select value={funnel} onChange={(event) => { setFunnel(event.target.value); setPage(1); }}><option value="">All funnels</option>{['TOFU', 'MOFU', 'BOFU'].map((item) => <option key={item}>{item}</option>)}</Select><button className={`button ${withoutContent ? 'primary' : ''}`} onClick={() => { setWithoutContent(!withoutContent); setPage(1); }}>{withoutContent ? 'Without content' : 'All pillars'}</button><span className="muted">{data.total} pillars</span></div><div className="table-wrap glass-card pillar-list"><table><thead><tr><th>Pillar</th><th>Angle / belief</th><th>Source creator</th><th>Platform</th><th>Content created</th><th>In production</th><th>Published</th><th /></tr></thead><tbody>{data.items.map((pillar: any) => <tr key={pillar.id} onClick={() => location.assign(`/pillars/${pillar.id}`)}><td><strong>{pillar.title || 'Untitled pillar'}</strong></td><td className="pillar-angle">{displayAngle(pillar.coreBelief || pillar.strongIdea || pillar.rawText)}</td><td>{pillar.sourceScraped?.competitor?.name || '—'}</td><td>{pillar.platform || pillar.sourceScraped?.platform || '—'}</td><td>{pillar.content_count || 0}</td><td>{pillar.in_production_count || 0}</td><td>{pillar.published_count || 0}</td><td><Link className="text-link" href={`/pillars/${pillar.id}`} onClick={(event) => event.stopPropagation()}>Open →</Link></td></tr>)}</tbody></table></div><div className="pagination"><button className="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {data.page} of {data.pages}</span><button className="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div></>;
}

export function HooksView() {
  const { data } = useSWR('/api/hooks', fetcher);
  if (!data) return <Skeleton />;
  return <><Header eyebrow="LIBRARY" title="Hook Database" /><GlassCard><div className="table-wrap"><table><thead><tr><th>Text</th><th>Category</th><th>Rhetorical type</th><th>Funnel</th><th>Uses</th><th /></tr></thead><tbody>{data.map((hook: any) => <tr key={hook.id}><td>{hook.text}</td><td>{hook.category || '—'}</td><td>{hook.type || '—'} {hook.isTemplate && <span className="status">Template</span>}</td><td>{hook.funnelFit || '—'}</td><td>{hook.usesCount}</td><td><button className="button" onClick={() => navigator.clipboard?.writeText(hook.text)}>Copy</button></td></tr>)}</tbody></table></div></GlassCard></>;
}

export function WatchView() {
  const { data } = useSWR('/api/veille', fetcher);
  if (!data) return <Skeleton />;
  return <><Header eyebrow="INTELLIGENCE" title="Competitor research" /><div className="table-wrap glass-card"><table><thead><tr><th>Title</th><th>Competitor</th><th>Platform</th><th>Views</th><th>Likes</th><th /></tr></thead><tbody>{data.map((post: any) => <tr key={post.id}><td>{post.title || 'Untitled'}</td><td>{post.competitor?.name || '—'}</td><td>{post.platform}</td><td>{post.views ?? 0}</td><td>{post.likes ?? 0}</td><td>{post.url && <a className="text-link" href={post.url} target="_blank" rel="noreferrer">Open ↗</a>}</td></tr>)}</tbody></table></div></>;
}

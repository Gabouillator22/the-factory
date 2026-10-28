'use client';

import { Select } from './ui/select'; import Link from 'next/link';
import useSWR from 'swr';
import { Search, ChevronRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EmptyState, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const platforms = ['all', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok'];
const formats = ['short', 'carousel_designed', 'carousel_thread', 'tweet', 'x_thread', 'youtube_long', 'linkedin_post'];
const statuses = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];

function number(value: unknown) { return Number(value || 0).toLocaleString('en-US'); }

export default function CreatorContentList({ competitorId }: { competitorId: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const platform = search.get('contentPlatform') || 'all';
  const format = search.get('contentFormat') || 'all';
  const status = search.get('contentStatus') || 'all';
  const q = search.get('contentQ') || '';
  const sort = search.get('contentSort') || 'newest';
  const params = new URLSearchParams({ ...(platform !== 'all' ? { platform } : {}), ...(format !== 'all' ? { format } : {}), ...(status !== 'all' ? { status } : {}), ...(q ? { q } : {}), sort });
  const { data } = useSWR(`/api/competitors/${competitorId}/content?${params.toString()}`, fetcher);
  if (!data) return <Skeleton />;
  function set(key: string, value: string) { const next = new URLSearchParams(search.toString()); if (value && value !== 'all') next.set(key, value); else next.delete(key); router.replace(`/research/competitors/${competitorId}?${next.toString()}`, { scroll: false }); }
  return <>
    <div className="kpis creator-content-kpis">
      {[['Content pieces', number(data.stats.total)], ['Published', number(data.stats.published)], ['In production', number(data.stats.in_production)], ['Total views', number(data.stats.views)], ['Comments', number(data.stats.comments)]].map(([label, value]) => <div className="tremor-metric" key={label}><small className="muted">{label}</small><strong>{value}</strong></div>)}
    </div>
    <div className="idea-toolbar creator-content-toolbar">
      <div className="filter-search"><Search size={15}/><input value={q} onChange={(event) => set('contentQ', event.target.value)} placeholder="Search this creator's content…" /></div>
      <div className="filter-chips">{platforms.map((item) => <button key={item} className={platform === item ? 'chip active' : 'chip'} onClick={() => set('contentPlatform', item)}>{item}</button>)}</div>
      <Select className="content-filter" value={format} onChange={(event) => set('contentFormat', event.target.value)}><option value="all">All formats</option>{formats.map((item) => <option value={item} key={item}>{item.replaceAll('_', ' ')}</option>)}</Select>
      <Select className="content-filter" value={status} onChange={(event) => set('contentStatus', event.target.value)}><option value="all">All statuses</option>{statuses.map((item) => <option value={item} key={item}>{item.replaceAll('_', ' ')}</option>)}</Select>
      <Select className="content-filter" value={sort} onChange={(event) => set('contentSort', event.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="views_desc">Views: high to low</option><option value="views_asc">Views: low to high</option><option value="comments_desc">Comments: high to low</option><option value="comments_asc">Comments: low to high</option></Select>
      <span className="filter-count">{number(data.total)} pieces</span>
    </div>
    {!data.items.length ? <EmptyState title="No content for this creator and filter" /> : <div className="idea-list">{data.items.map((piece: any) => <Link className="glass-card idea-list-row" href={`/content/${piece.id}`} key={piece.id}><div className="idea-main"><div className="idea-title-line"><h3>{piece.title || 'Untitled content'}</h3><ChevronRight size={16}/></div><p>{piece.hook_text || 'No hook yet.'}</p><div className="idea-meta"><span className="status">{piece.status === 'idea_validated' ? 'Idea validated' : String(piece.status).replaceAll('_', ' ')}</span>{piece.status === 'idea_validated' && <span className="validated-badge">Validated</span>}<span>{piece.platform?.join(' · ')}</span><span>{String(piece.format).replaceAll('_', ' ')}</span><span>{piece.views ? `${number(piece.views)} views` : 'No views'}</span><span>{piece.comments ? `${number(piece.comments)} comments` : 'No comments'}</span>{piece.pillar_title && <span>{piece.pillar_title}</span>}</div></div></Link>)}</div>}
  </>;
}

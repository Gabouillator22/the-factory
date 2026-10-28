'use client';

import { Select } from './ui/select'; import useSWR from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, ArrowRight } from 'lucide-react';
import { Breadcrumbs } from './ui/breadcrumbs';
import { EmptyState, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const platforms = ['all', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok'];

export default function ScrapedList() {
  const router = useRouter();
  const search = useSearchParams();
  const platform = search.get('platform') || 'all';
  const query = search.get('q') || '';
  const transcript = search.get('transcript') || 'with';
  const analysis = search.get('analysis') || '';
  const endpoint = `/api/veille?${platform !== 'all' ? `platform=${platform}&` : ''}transcript=${transcript}${analysis ? `&analysis=${analysis}` : ''}&q=${encodeURIComponent(query)}`;
  const { data } = useSWR(endpoint, fetcher);
  if (!data) return <Skeleton />;
  const set = (key: string, value: string) => { const params = new URLSearchParams(search.toString()); value && value !== 'all' ? params.set(key, value) : params.delete(key); router.replace(`/scraped?${params.toString()}`, { scroll: false }); };
  return <><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Scraped' }]} /><div className="page-head"><div><p className="eyebrow">CONTENT INTELLIGENCE</p><h1>Scraped content</h1><p className="muted">Posts with transcripts are shown by default.</p></div><span className="status">{data.length} posts</span></div><div className="idea-toolbar"><div className="filter-search"><Search size={15} /><input value={query} onChange={(event) => set('q', event.target.value)} placeholder="Search content…" /></div><div className="filter-chips">{platforms.map((item) => <button className={platform === item ? 'chip active' : 'chip'} key={item} onClick={() => set('platform', item)}>{item === 'all' ? 'All' : item}</button>)}</div><label className="transcript-check"><input type="checkbox" checked={transcript === 'with'} onChange={(event) => set('transcript', event.target.checked ? 'with' : 'without')} /> Has transcript</label><Select className="content-filter" value={analysis} onChange={(event) => set('analysis', event.target.value)} aria-label="Filter AI analysis"><option value="">All AI analysis</option><option value="analyzed">AI analyzed</option><option value="not_analyzed">Needs AI analysis</option></Select></div>{!data.length ? <EmptyState title="No scraped content for this filter" message="Enable both transcript states or choose another platform." /> : <div className="idea-list">{data.map((post: any) => <article className="glass-card idea-list-row" key={post.id}><Link className="idea-main" href={`/research/posts/${post.id}`}><div className="idea-title-line"><h3>{post.title || 'Untitled'}</h3><ArrowRight size={16} /></div><p>{post.summary || post.reusableAngle || 'No summary available.'}</p><div className="idea-meta"><span className="status">{post.platform}</span><span>{post.competitor?.name || 'Unknown creator'}</span><span>{(post.views || 0).toLocaleString('en-US')} views</span><span>{post.transcript?.text?.trim() ? 'transcript available' : 'no transcript'}</span><span>{post.aiAnalyzedAt ? 'AI analyzed' : 'needs analysis'}</span></div></Link><div className="idea-actions"><Link className="button button-sm" href={`/research/posts/${post.id}`}>Open post</Link></div></article>)}</div>}</>;
}

'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Sparkles, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Breadcrumbs } from './ui/breadcrumbs';
import { EmptyState, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const platforms = ['all', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok'];
export default function IdeasList() {
  const router = useRouter(); const search = useSearchParams(); const platform = search.get('platform') || 'all'; const q = search.get('q') || '';
  const { data, mutate } = useSWR(`/api/ideas?platform=${platform}&q=${encodeURIComponent(q)}`, fetcher);
  if (!data) return <Skeleton />;
  const set = (key: string, value: string) => { const p = new URLSearchParams(search.toString()); value && value !== 'all' ? p.set(key, value) : p.delete(key); router.replace(`/pillars?${p.toString()}`, { scroll: false }); };
  async function score(id: string) { const response = await fetch('/api/agents/score-idea', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ideaId: id }) }); if (response.ok) { toast.success('Idea scored by AI'); mutate(); } else toast.error('AI scoring failed'); }
  return <><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Pillars' }]} /><div className="page-head"><div><p className="eyebrow">STRATEGIC IDEAS</p><h1>Pillars</h1><p className="muted">Fixed ideas that can become content.</p></div><Link className="button primary" href="/pillars?capture=1">+ Capture a pillar</Link></div><div className="idea-toolbar"><div className="filter-search"><Search size={15} /><input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search pillars…" /></div><div className="filter-chips">{platforms.map((item) => <button className={platform === item ? 'chip active' : 'chip'} key={item} onClick={() => set('platform', item)}>{item === 'all' ? 'All' : item}</button>)}</div><span className="filter-count">{data.items.length} pillars</span></div>{!data.items.length ? <EmptyState title="No pillars for this filter" /> : <div className="idea-list">{data.items.map((idea: any) => <article className="glass-card idea-list-row" key={idea.id}><Link className="idea-main" href={`/pillars/${idea.id}`}><div className="idea-title-line"><h3>{idea.title}</h3><ChevronRight size={16} /></div><p>{idea.rawText || 'No source text.'}</p><div className="idea-meta"><span>{idea.platform || 'platform not defined'}</span><span>{idea.score !== null ? `score ${idea.score}` : 'not scored'}</span><span>{new Date(idea.createdAt).toLocaleDateString('en-US')}</span></div></Link><div className="idea-actions"><button className="button button-sm" onClick={() => score(idea.id)}><Sparkles size={14} /> {idea.score !== null ? 'Rescore' : 'Score with AI'}</button></div></article>)}</div>}</>;
}

'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GlassCard, Skeleton, EmptyState } from './ui';
import NewPillarButton from './new-pillar-button';
import { PlatformDots } from './platform-row';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function PillarsTopList() {
  const router = useRouter(); const search = useSearchParams(); const query = search.toString(); const { data } = useSWR(`/api/pillars?${query}`, fetcher);
  if (!data) return <Skeleton />;
  function update(key: string, value: string) { const next = new URLSearchParams(query); if (value) next.set(key, value); else next.delete(key); router.replace(`/pillars?${next.toString()}`); }
  return <><div className="page-head"><div><p className="eyebrow">IDEATION</p><h1>Pillars</h1><p className="muted">Fixed ideas at the top of the content system. Content carries the production status.</p></div><NewPillarButton /></div><div className="pillar-toolbar glass-card"><label><Search size={14}/><input value={search.get('q') || ''} onChange={(event) => update('q', event.target.value)} placeholder="Search title, idea, target…" /></label><select value={search.get('theme') || ''} onChange={(event) => update('theme', event.target.value)}><option value="">All themes</option>{data.themes.map((theme: any) => <option value={theme.id} key={theme.id}>{theme.name}</option>)}</select><label className="check"><input type="checkbox" checked={search.get('withoutContent') === '1'} onChange={(event) => update('withoutContent', event.target.checked ? '1' : '')} /> No contents yet</label><span className="muted"><SlidersHorizontal size={14}/> {data.total} pillars</span></div>{!data.items.length ? <EmptyState title="No pillars match these filters" /> : <div className="pillar-card-grid">{data.items.map((pillar: any) => <article className="glass-card pillar-card" key={pillar.id}><div className="pillar-card-top"><span className="eyebrow">{pillar.pillarTheme?.name || 'NO THEME'}</span><PlatformDots counts={pillar.stats?.platform_counts} /></div><Link href={`/pillars/${pillar.id}`}><h2>{pillar.title}</h2></Link><p>{pillar.beliefStatement || 'No core idea defined yet.'}</p><small className="muted">{pillar.icpSegment || 'Target not defined'}</small><div className="pillar-card-foot"><span>{Number(pillar.stats?.content_count || 0)} contents</span><span>{Number(pillar.stats?.published_count || 0)} published</span><Link className="text-link" href={`/pillars/${pillar.id}`}>Open →</Link></div></article>)}</div>}</>;
}

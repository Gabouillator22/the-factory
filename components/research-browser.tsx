'use client';

import { Select } from './ui/select'; import Link from 'next/link';
import useSWR from 'swr';
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, Grid2X2, List, Search, X } from 'lucide-react';
import { Breadcrumbs } from './ui/breadcrumbs';
import { EmptyState, Skeleton } from './ui';
import { toast } from 'sonner';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const platformNames: Record<string, string> = { instagram: 'Instagram', youtube: 'YouTube', x: 'X', tiktok: 'TikTok', linkedin: 'LinkedIn', email: 'Email' };

function AnalysisFields({ analysis }: { analysis: any }) {
  return <section className="transcript-ai-result"><div className="section-head"><h3>AI transcript analysis</h3><span className="status">Analyzed</span></div><p><strong>Suggested pillar title:</strong> {analysis.title || '—'}</p><p><strong>Big idea:</strong> {analysis.bigIdea || '—'}</p><p><strong>Original angle:</strong> {analysis.angle || '—'}</p><p><strong>Specific example:</strong> {analysis.specificExample || '—'}</p><p><strong>Summary:</strong> {analysis.summary || '—'}</p><p><strong>Who:</strong> {analysis.who || analysis.audience || '—'}</p><p><strong>Pain:</strong> {analysis.pain || '—'}</p><p><strong>Why it works:</strong> {analysis.why || '—'}</p><p><strong>Extracted hook:</strong> {analysis.hook || '—'}</p><p><strong>Hook pattern:</strong> {analysis.hookPattern || '—'}</p><p><strong>CTA:</strong> {analysis.cta || '—'}</p>{analysis.contentFormats?.length > 0 && <p><strong>Formats:</strong> {analysis.contentFormats.join(' · ')}</p>}{analysis.keyClaims?.length > 0 && <div><strong>Key claims:</strong><ul>{analysis.keyClaims.map((claim: string) => <li key={claim}>{claim}</li>)}</ul></div>}<p><strong>Recommendation:</strong> {analysis.recommendation || '—'}{typeof analysis.confidence === 'number' ? ` · ${Math.round(analysis.confidence * 100)}% confidence` : ''}</p></section>;
}

export default function ResearchBrowser({ platform, converted = false }: { platform?: string; converted?: boolean }) {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [creator, setCreator] = useState('');
  const [since, setSince] = useState('');
  const [withTranscript, setWithTranscript] = useState(true);
  const [withoutTranscript, setWithoutTranscript] = useState(false);
  const [sort, setSort] = useState('views');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [analysisFilter, setAnalysisFilter] = useState('');
  const [pillarFilter, setPillarFilter] = useState(converted ? 'yes' : 'no');
  const [selected, setSelected] = useState<any>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const transcript = withTranscript && !withoutTranscript ? 'with' : !withTranscript && withoutTranscript ? 'without' : 'all';
  const params = new URLSearchParams({ page: String(page), limit: '50', sort, order, ...(platform ? { platform } : {}), ...(query ? { q: query } : {}), ...(creator ? { creator } : {}), ...(since ? { since } : {}), ...(transcript !== 'all' ? { transcript } : {}), ...(analysisFilter ? { analysis: analysisFilter } : {}), ...(pillarFilter ? { transformed: pillarFilter } : {}) });
  const { data, mutate, isLoading } = useSWR(`/api/research?${params.toString()}`, fetcher);
  const stats = useSWR('/api/research?limit=20', fetcher).data?.stats || [];
  const creators = useMemo(() => Array.from(new Map((data?.items || []).filter((item: any) => item.competitor).map((item: any) => [item.competitor.id, item.competitor])).values()), [data]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!selected || ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement)?.tagName)) return;
      const items = data?.items || [];
      const index = items.findIndex((item: any) => item.id === selected.id);
      if (event.key === 'ArrowDown' && items[index + 1]) setSelected(items[index + 1]);
      if (event.key === 'ArrowUp' && items[index - 1]) setSelected(items[index - 1]);
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, data]);

  useEffect(() => {
    if (!selected) return;
    setDraftTitle(selected.aiAnalysis?.title || (selected.competitor?.name ? `The lesson ${selected.competitor.name} misses about ${selected.platform}` : 'A sharper lesson from this source'));
  }, [selected]);

  async function turnIntoPillar() {
    if (!selected || !draftTitle.trim()) return;
    if (!selected.aiAnalysis) return toast.error('Analyze this post with AI before creating a pillar');
    const response = await fetch(`/api/scraped/${selected.id}/to-idea`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: draftTitle }) });
    const raw = await response.text();
    let result: any = {};
    try { result = JSON.parse(raw); } catch { return toast.error(response.ok ? 'The server returned an invalid response. Please retry.' : `The server is temporarily unavailable (${response.status}). Please retry.`); }
    if (!response.ok) return toast.error(result.error || 'Could not create pillar');
    toast.success(result.existing ? 'Pillar already exists' : 'Pillar created');
    await mutate();
    setSelected({ ...selected, pillars: [result.pillar], transformed: true });
  }

  async function bulkGenerate() {
    if (!checked.length) return toast.error('Select at least one post');
    toast.info('Research-to-ideas is not wired in this workspace yet. Open one post to create a rewritten pillar.');
  }

  async function analyzePost(post: any) {
    const response = await fetch(`/api/research/${post.id}/analyze`, { method: 'POST' });
    const result = await response.json();
    if (!response.ok) return toast.error(result.error || 'Could not analyze transcript');
    const next = { ...post, aiAnalysis: result.analysis, reusableAngle: result.analysis?.angle, aiAnalyzedAt: result.analyzedAt };
    setSelected(next);
    setDraftTitle(next.aiAnalysis?.title || draftTitle);
    await mutate((current: any) => current ? { ...current, items: current.items.map((item: any) => item.id === post.id ? next : item) } : current, { revalidate: false });
    toast.success('Transcript analyzed');
  }

  if (!data || isLoading) return <Skeleton />;
  const currentStats = stats.find((item: any) => item.platform === platform);
  return <>
    <Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Scraping' }, ...(platform ? [{ label: platformNames[platform] || platform }] : [{ label: converted ? 'Pillars made' : 'All posts' }])]} />
    <div className="page-head research-head"><div><h1>{converted ? 'Pillars made' : platform ? `${platformNames[platform] || platform} scraping` : 'All scraped posts'}</h1><p className="muted">{currentStats ? `${currentStats.total} posts · ${currentStats.transformed} transformed` : `${data.total} posts in the research library`}</p></div><div className="top-actions"><button className={`button ${view === 'table' ? 'primary' : ''}`} onClick={() => setView('table')}><List size={15} />Table</button><button className={`button ${view === 'grid' ? 'primary' : ''}`} onClick={() => setView('grid')}><Grid2X2 size={15} />Grid</button></div></div>
    <div className="research-toolbar"><label className="filter-search"><Search size={15} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search captions or transcripts" /></label><Select value={creator} onChange={(event) => { setCreator(event.target.value); setPage(1); }}><option value="">All creators</option>{creators.map((item: any) => <option value={item.id} key={item.id}>{item.name}</option>)}</Select><Select value={since} onChange={(event) => { setSince(event.target.value); setPage(1); }}><option value="">Any date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></Select><Select value={analysisFilter} onChange={(event) => { setAnalysisFilter(event.target.value); setPage(1); }} aria-label="Filter AI analysis"><option value="">AI analysis: All</option><option value="analyzed">AI analyzed</option><option value="not_analyzed">Needs AI analysis</option></Select><Select value={pillarFilter} onChange={(event) => { setPillarFilter(event.target.value); setPage(1); }} aria-label="Filter pillar usage"><option value="">Pillars: All</option><option value="no">Not used as pillar</option><option value="yes">Already used as pillar</option></Select><details className="sort-menu"><summary><ArrowUpDown size={14} /> Sort: {sort === 'views' ? 'Views' : sort === 'likes' ? 'Likes' : sort === 'comments' ? 'Comments' : sort === 'date' ? 'Date' : 'Creator'} · {order === 'desc' ? 'High' : 'Low'}</summary><div className="sort-menu-body"><p className="eyebrow">Sort by</p>{[['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['date', 'Date'], ['creator', 'Creator']].map(([value, label]) => <button type="button" className={sort === value ? 'active' : ''} key={value} onClick={() => { setSort(value); setPage(1); }}>{label}</button>)}<p className="eyebrow">Order</p><div className="sort-order"><button type="button" className={order === 'desc' ? 'active' : ''} onClick={() => { setOrder('desc'); setPage(1); }}>High</button><button type="button" className={order === 'asc' ? 'active' : ''} onClick={() => { setOrder('asc'); setPage(1); }}>Low</button></div></div></details><fieldset className="transcript-filters"><legend>Transcript</legend><label><input type="checkbox" checked={withTranscript} onChange={() => { setWithTranscript(!withTranscript); setPage(1); }} /> Has transcript</label><label><input type="checkbox" checked={withoutTranscript} onChange={() => { setWithoutTranscript(!withoutTranscript); setPage(1); }} /> No transcript</label></fieldset><span className="muted">{data.total} results</span></div>
    <div className="research-platforms">{[{ label: 'All posts', href: '/research', total: stats.reduce((sum: number, item: any) => sum + item.total, 0), transformed: stats.reduce((sum: number, item: any) => sum + item.transformed, 0) }, ...stats.map((item: any) => ({ label: platformNames[item.platform] || item.platform, href: `/research/${item.platform}`, total: item.total, transformed: item.transformed }))].map((item: any) => <Link className="research-source" href={item.href} key={item.href}><strong>{item.label}</strong><span>{item.total - item.transformed} new · {item.total} total</span></Link>)}</div>
    {checked.length > 0 && <div className="research-bulk"><span>{checked.length} selected</span><button className="button" onClick={() => Promise.all(checked.slice(0, 10).map((id) => analyzePost(data.items.find((item: any) => item.id === id))))}>Analyze selected transcripts</button><button className="button primary" onClick={bulkGenerate}>Turn {checked.length} posts into pillars</button></div>}
    {!data.items.length ? <EmptyState title="No posts match these filters" message="Clear a filter or choose another source." /> : view === 'grid' ? <div className="research-grid">{data.items.map((item: any) => <button className="research-card glass-card" key={item.id} onClick={() => setSelected(item)}><div className={`research-thumb ${item.platform}`}>{platformNames[item.platform] || item.platform}</div><strong>{item.title || 'Untitled post'}</strong><small>{item.competitor?.name || 'Unknown creator'} · {(item.views || 0).toLocaleString('en-US')} views</small><span>{item.analyzed ? '✓ AI analyzed' : 'Needs analysis'} · {item.transformed ? '✓ Pillar' : 'Not used'}</span></button>)}</div> : <div className="table-wrap glass-card research-table"><table><thead><tr><th><input type="checkbox" aria-label="Select all visible posts" checked={checked.length === data.items.length} onChange={() => setChecked(checked.length === data.items.length ? [] : data.items.map((item: any) => item.id))} /></th><th>Post</th><th>Creator</th><th>Views</th>{(!platform || platform === 'instagram' || platform === 'x' || platform === 'tiktok' || platform === 'linkedin') && <><th>Likes</th><th>Comments</th><th>Published</th></>}<th>AI analysis</th><th>Pillar status</th><th /></tr></thead><tbody>{data.items.map((item: any) => <tr key={item.id} onClick={() => setSelected(item)}><td onClick={(event) => event.stopPropagation()}><input type="checkbox" checked={checked.includes(item.id)} onChange={() => setChecked(checked.includes(item.id) ? checked.filter((id) => id !== item.id) : [...checked, item.id])} aria-label={`Select ${item.title || 'post'}`} /></td><td className="research-post-cell"><div className={`research-thumb ${item.platform}`}>{platformNames[item.platform] || item.platform}</div><span><strong>{item.title || 'Untitled post'}</strong><small>{item.summary || 'No caption imported.'}</small></span></td><td>{item.competitor ? <Link href={`/research/competitors/${item.competitor.id}`} onClick={(event) => event.stopPropagation()}>{item.competitor.name}</Link> : '—'}</td><td>{item.views == null ? '—' : item.views.toLocaleString('en-US')}</td>{(!platform || platform === 'instagram' || platform === 'x' || platform === 'tiktok' || platform === 'linkedin') && <><td>{item.likes == null ? '—' : item.likes.toLocaleString('en-US')}</td><td>{item.comments == null ? '—' : item.comments.toLocaleString('en-US')}</td><td>{item.publishedAt ? new Date(item.publishedAt).toLocaleDateString('en-US') : '—'}</td></>}<td>{item.analyzed ? <span className="status">Analyzed</span> : <span className="muted">Needs analysis</span>}</td><td>{item.transformed ? <span className="status"><Link href={`/pillars/${item.ideas[0].id}`} onClick={(event) => event.stopPropagation()}>✓ Used · Open</Link></span> : <span className="muted">Not used</span>}</td><td>{item.url && <a href={item.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}><ExternalLink size={14} /></a>}<ArrowUpDown size={13} className="muted" /></td></tr>)}</tbody></table></div>}
    <div className="pagination"><button className="button" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Previous</button><span>Page {data.page} of {data.pages}</span><button className="button" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>Next</button></div>
    {selected && <aside className="research-drawer" role="dialog" aria-label="Post preview"><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close preview"><X size={18} /></button><p className="eyebrow">{platformNames[selected.platform] || selected.platform} · Preview</p><h2>{selected.title || 'Untitled post'}</h2><p className="muted">{selected.competitor?.name || 'Unknown creator'} · {(selected.views || 0).toLocaleString('en-US')} views · {(selected.comments || 0).toLocaleString('en-US')} comments</p>{selected.url && <a className="button" href={selected.url} target="_blank" rel="noreferrer">Open original <ExternalLink size={14} /></a>}<section><h3>Caption and source</h3><p>{selected.summary || 'No summary available.'}</p>{selected.transcript?.summary && <p className="muted">{selected.transcript.summary}</p>}</section>{selected.aiAnalysis ? <AnalysisFields analysis={selected.aiAnalysis} /> : <section><p className="muted">Analyze this transcript before creating a pillar. The AI analysis extracts the big idea, reusable angle, title, audience, pain, why, hook, CTA, formats, and claims.</p><button className="button" onClick={() => analyzePost(selected)} disabled={!selected.transcript?.text?.trim()}>Analyze transcript with AI</button></section>}<details><summary>Transcript</summary><p>{selected.transcript?.text || 'No transcript linked.'}</p></details>{selected.transformed ? <Link className="button primary" href={`/pillars/${(selected.pillars?.[0] || selected.ideas?.[0])?.id}`}>Open pillar</Link> : <section><h3>Create a pillar from this analysis</h3><input value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} placeholder="Edit the pillar title" /><button className="button primary" disabled={!selected.aiAnalysis || !draftTitle.trim()} onClick={turnIntoPillar}>{selected.aiAnalysis ? 'Create pillar' : 'Analyze before creating a pillar'}</button></section>}<Link className="text-link" href={`/research/posts/${selected.id}`}>Open full page →</Link></aside>}
  </>;
}

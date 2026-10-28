'use client';

import { useMemo, useState } from 'react';
import { Select } from './ui/select';
import useSWR from 'swr';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search, ChevronRight, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Breadcrumbs } from './breadcrumbs';
import { EmptyState, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const platforms = ['all', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok'];
const statuses = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];
const labels: Record<string, string> = { idea: 'Idea', idea_validated: 'Idea validated', writing: 'Writing', scripted: 'Scripted', script_approved: 'Script approved', ready_to_shoot: 'Ready to shoot', shot: 'Shot', ready_to_edit: 'Ready to edit', editing: 'Editing', ready_to_post: 'Ready to post', posted: 'Posted' };
const formats = ['short', 'carousel_designed', 'carousel_thread', 'tweet', 'x_thread', 'youtube_long', 'linkedin_post'];

export default function ContentIdeasList() {
  const search = useSearchParams();
  const router = useRouter();
  const platform = search.get('platform') || 'all';
  const format = search.get('format') || 'all';
  const status = search.get('status') || 'all';
  const q = search.get('q') || '';
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const query = new URLSearchParams();
  if (platform !== 'all') query.set('platform', platform);
  if (format !== 'all') query.set('format', format);
  if (status !== 'all') query.set('status', status);
  const { data, mutate } = useSWR(`/api/content-ideas?${query.toString()}`, fetcher);
  const rows = useMemo(() => (data?.items || []).filter((x: any) => !q || `${x.title || ''} ${x.hookText || ''}`.toLowerCase().includes(q.toLowerCase())), [data, q]);
  if (!data) return <Skeleton />;
  const set = (key: string, value: string) => {
    const p = new URLSearchParams(search.toString());
    value && value !== 'all' ? p.set(key, value) : p.delete(key);
    router.replace(`/content?${p.toString()}`, { scroll: false });
    setSelected([]);
  };
  const setChecked = (id: string, checked: boolean) => setSelected((current) => checked ? [...new Set([...current, id])] : current.filter((x) => x !== id));
  const targets = rows.filter((row: any) => selected.includes(row.id) && (status === 'idea_validated' ? row.status === 'idea_validated' : row.status === 'idea'));
  async function bulkValidate(next: 'idea_validated' | 'idea') {
    if (!targets.length) return toast.error(next === 'idea_validated' ? 'Select ideas still in Idea' : 'Select validated ideas');
    setBusy(true);
    const results = await Promise.all(targets.map(async (piece: any) => {
      const response = await fetch(`/api/pieces/${piece.id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: next, createdBy: 'human' }) });
      return response.ok;
    }));
    const done = results.filter(Boolean).length;
    toast[done === targets.length ? 'success' : 'error'](`${done} of ${targets.length} ${next === 'idea_validated' ? 'validated' : 'moved back to Idea'}`);
    setSelected([]);
    await mutate();
    setBusy(false);
  }

  return <>
    <Breadcrumbs items={[{ label: 'Ideation', href: '/pillars' }, { label: 'Content ideas' }]} />
    <div className="page-head"><div><p className="eyebrow">CONTENT BANK</p><h1>Content ideas</h1><p className="muted">Pieces moving through production, filtered by platform, format, or status.</p></div></div>
    <div className="idea-toolbar">
      <div className="filter-search"><Search size={15} /><input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search content…" /></div>
      <div className="filter-chips">{platforms.map((p) => <button key={p} className={platform === p ? 'chip active' : 'chip'} onClick={() => set('platform', p)}>{p}</button>)}</div>
      <Select className="content-filter" value={format} onChange={(e) => set('format', e.target.value)}><option value="all">All formats</option>{formats.map((f) => <option value={f} key={f}>{f.replaceAll('_', ' ')}</option>)}</Select>
      <Select className="content-filter" value={status} onChange={(e) => set('status', e.target.value)}><option value="all">All statuses</option>{statuses.map((s) => <option value={s} key={s}>{labels[s]}</option>)}</Select>
      <span className="filter-count">{rows.length} pieces</span>
    </div>
    {selected.length > 0 && <div className="pipeline-bulk-bar"><strong>{selected.length} selected</strong><button className="button primary" disabled={busy} onClick={() => void bulkValidate('idea_validated')}><CheckCircle2 size={14} /> Validate selected</button><button className="button" disabled={busy} onClick={() => void bulkValidate('idea')}>Un-validate</button><button className="button" onClick={() => setSelected([])}>Clear</button></div>}
    {!rows.length ? <EmptyState title="No content ideas for this filter" /> : <div className="idea-list">{rows.map((piece: any) => <div className="glass-card idea-list-row" key={piece.id}>
      <label className="idea-row-select"><input type="checkbox" checked={selected.includes(piece.id)} onChange={(e) => setChecked(piece.id, e.target.checked)} aria-label={`Select ${piece.title || 'content'}`} /></label>
      <Link href={`/content/${piece.id}`} className="idea-main"><div className="idea-title-line"><h3>{piece.title || piece.idea?.title || 'Untitled content'}</h3><ChevronRight size={16} /></div><p>{piece.hookText || 'No hook yet.'}</p><div className="idea-meta"><span className="status">{labels[piece.status] || piece.status}</span>{piece.status === 'idea_validated' && <span className="validated-badge">Validated</span>}<span>{(piece.platform || []).join(' · ')}</span><span>{piece.format}</span><span>{piece.pillar?.title || piece.idea?.title || 'No linked pillar'}</span></div></Link>
    </div>)}</div>}
  </>;
}

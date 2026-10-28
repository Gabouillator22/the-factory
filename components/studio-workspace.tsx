'use client';

import { Select } from './ui/select'; import { useMemo, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { ArrowRight, Clapperboard, Mic2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const deliveryModes = [
  ['talking_through', 'Talking it through'],
  ['build_diary', 'Build diary'],
  ['walkthrough', 'Walkthrough'],
  ['story_retrospective', 'Story / retrospective'],
  ['structured_teaching', 'Structured teaching'],
];

export default function StudioWorkspace() {
  const { data, mutate, isLoading } = useSWR('/api/pieces?status=idea', fetcher);
  const [pieceId, setPieceId] = useState('');
  const [take, setTake] = useState('');
  const [mode, setMode] = useState('talking_through');
  const [saving, setSaving] = useState(false);
  const pieces = data?.items || [];
  const selected = useMemo(() => pieces.find((piece: any) => piece.id === pieceId) || pieces[0], [pieces, pieceId]);

  async function saveTake() {
    if (!selected || !take.trim()) return toast.error('Choose a piece and write your raw take first.');
    setSaving(true);
    try {
      const [noteResponse, modeResponse] = await Promise.all([
        fetch(`/api/pieces/${selected.id}/notes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body: take.trim(), type: 'idea' }) }),
        fetch(`/api/pieces/${selected.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deliveryMode: mode }) }),
      ]);
      if (!noteResponse.ok || !modeResponse.ok) throw new Error('Could not save the take');
      setTake('');
      await mutate();
      toast.success('Raw take saved to this content');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save'); }
    finally { setSaving(false); }
  }

  return <main className="studio-page">
    <header className="studio-heading"><div><h1>Make something real.</h1><p>Start with what you noticed, tried, or want to explain. Shape it into content when you’re ready.</p></div><Link className="button" href="/production/pipeline"><Clapperboard size={16}/> Production queue</Link></header>
    <div className="studio-grid">
      <section className="studio-capture">
        <div className="studio-section-title"><span className="studio-icon"><Mic2 size={17}/></span><div><h2>Capture a raw take</h2><p>Write it the way you’d tell a friend. Rough is useful.</p></div></div>
        {isLoading ? <p className="muted">Loading your ideas…</p> : !pieces.length ? <div className="studio-empty"><p>No idea pieces yet. Start with a pillar, then capture your take here.</p><Link className="button primary" href="/pillars">Open pillars <ArrowRight size={15}/></Link></div> : <>
          <label className="studio-label">Content idea<Select value={selected?.id || ''} onChange={(event) => setPieceId(event.target.value)}>{pieces.map((piece: any) => <option key={piece.id} value={piece.id}>{piece.title || 'Untitled content'}</option>)}</Select></label>
          <label className="studio-label">How do you want to tell it?<Select value={mode} onChange={(event) => setMode(event.target.value)}>{deliveryModes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></label>
          <label className="studio-label">Your raw take<textarea value={take} onChange={(event) => setTake(event.target.value)} placeholder="What happened? What did you try? What surprised you? What can you actually show?" rows={9}/></label>
          <div className="studio-capture-footer"><span>Keep the original details. We’ll shape the story from your material.</span><button className="button primary" onClick={saveTake} disabled={saving || !take.trim()}>{saving ? 'Saving…' : 'Save raw take'}</button></div>
        </>}
      </section>
      <aside className="studio-side"><div className="studio-side-head"><h2>Your ideas</h2><Link href="/ideas">All ideas <ArrowRight size={14}/></Link></div>{pieces.slice(0,8).map((piece:any)=><Link key={piece.id} href={`/content/${piece.id}`} className="studio-piece"><span><strong>{piece.title||'Untitled content'}</strong><small>{piece.platform?.join(' · ')} · {piece.format} · {piece.status}</small></span><ArrowRight size={15}/></Link>)}{!isLoading&&!pieces.length&&<p className="muted">Your next piece starts with a pillar.</p>}</aside>
    </div>
    <section className="studio-next"><Sparkles size={16}/><span><strong>Next in the creative loop</strong><small>Open an idea to build its script, plan visuals, and keep production notes together.</small></span>{selected&&<Link href={`/content/${selected.id}`}>Open selected idea <ArrowRight size={15}/></Link>}</section>
  </main>;
}

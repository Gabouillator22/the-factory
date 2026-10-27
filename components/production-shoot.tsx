'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Play, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Breadcrumbs } from './breadcrumbs';
import { EmptyState, Skeleton } from './ui';
const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function ProductionShoot() {
  const { data, mutate } = useSWR('/api/production?status=to_shoot', fetcher);
  const [index, setIndex] = useState(0); const [session, setSession] = useState(false); const [auto, setAuto] = useState(false);
  if (!data) return <Skeleton />; const pieces = data.pieces || []; const piece = pieces[index];
  async function markShot() { if (!piece) return; const r = await fetch(`/api/pieces/${piece.id}`, { method: 'PATCH', headers: {'content-type':'application/json'}, body: JSON.stringify({ status: 'shot' }) }); if (!r.ok) { toast.error('Could not mark as shot'); return; } toast.success('Marked as shot'); if (index + 1 < pieces.length) setIndex(index + 1); else { setSession(false); mutate(); } }
  if (!pieces.length) return <><Breadcrumbs items={[{label:'Production',href:'/production'},{label:'Shoot'}]}/><EmptyState title="Nothing is ready to shoot"/></>;
  return <div><Breadcrumbs items={[{label:'Production',href:'/production'},{label:'Shoot'}]}/><div className="page-head"><div><p className="eyebrow">SHOOT MODE</p><h1>Today's shoot</h1><p className="muted">{pieces.length} pieces ready to record.</p></div><button className="button primary" onClick={() => setSession(true)}><Play size={15}/>Start shoot session</button></div>{session ? <div className="shoot-session"><aside className="shoot-queue"><p className="eyebrow">QUEUE</p>{pieces.map((p:any,i:number)=><button className={i===index?'active':''} key={p.id} onClick={()=>setIndex(i)}>{i+1}. {p.title||'Untitled'}</button>)}</aside><section className="teleprompter"><p className="eyebrow">{(piece.platform||[]).join(' · ')} · {piece.format}</p><h2>{piece.title || 'Untitled content'}</h2><div className="teleprompter-copy">{piece.scripts?.[0]?.body || piece.hookText || 'No script yet. Open the content page to generate one.'}</div><div className="shoot-controls"><button className="button" onClick={()=>setIndex(Math.max(0,index-1))}><ChevronLeft size={15}/>Previous</button><button className="button" onClick={()=>setAuto(!auto)}>{auto?'Pause scroll':'Auto scroll'}</button><button className="button primary" onClick={markShot}><Camera size={15}/>Shot ✓</button><button className="button" onClick={()=>setIndex(Math.min(pieces.length-1,index+1))}>Next<ChevronRight size={15}/></button></div></section><aside className="shoot-pack"><p className="eyebrow">SHOOT PACK</p><h3>Production notes</h3><p>{piece.notesText || 'No shoot pack yet.'}</p><Link className="button" href={`/contenu/${piece.id}`}><Sparkles size={15}/>Open content</Link></aside></div> : <div className="shoot-grid">{pieces.map((p:any)=><Link href={`/contenu/${p.id}`} className="glass-card" key={p.id}><p className="eyebrow">{(p.platform||[]).join(' · ')}</p><h3>{p.title || 'Untitled content'}</h3><p className="muted">{p.scripts?.[0]?.body?.slice(0,140) || 'No script yet.'}</p></Link>)}</div>}</div>;
}

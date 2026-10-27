'use client';
import ViewportBackdrop from './viewport-backdrop';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';

const options: Record<string, {id:string;label:string}[]> = {
  instagram:[{id:'short',label:'Reel'},{id:'carousel_designed',label:'Carousel'}],
  youtube:[{id:'youtube_long',label:'Long-form video'},{id:'short',label:'Short'}],
  x:[{id:'tweet',label:'Post'},{id:'x_thread',label:'Thread'}],
  linkedin:[{id:'linkedin_post',label:'Post'},{id:'carousel_thread',label:'Document carousel'}],
  tiktok:[{id:'short',label:'Short video'}]
};

export default function NewContentModal({pillarId, open, onClose}: {pillarId?:string; open:boolean; onClose:()=>void}) {
  const router=useRouter();
  const [platform,setPlatform]=useState('instagram');
  const [format,setFormat]=useState('short');
  const [busy,setBusy]=useState(false);
  if(!open)return null;
  async function create(){
    setBusy(true);
    try {
      if(!pillarId) throw new Error('A source pillar is required');
      const response=await fetch(`/api/pillars/${pillarId}/piece`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({platform,format})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || 'Could not create content; your pillar was retained');
      toast.success('Content created and linked to its pillar');
      onClose(); router.push(`/content/${data.id}`);
    } catch(error) { toast.error(error instanceof Error ? error.message : 'Could not create content'); }
    finally { setBusy(false); }
  }
  return <ViewportBackdrop className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&!busy&&onClose()}><div className="glass-card modal" role="dialog" aria-modal="true" aria-labelledby="new-content-title"><div className="section-head"><div><p className="eyebrow">NEW CONTENT</p><h2 id="new-content-title">Create a piece</h2></div><button className="icon-button" aria-label="Close" onClick={onClose} disabled={busy}><X size={18}/></button></div><p className="muted">Choose the destination platform and format for this pillar.</p><div className="filter-chips">{Object.keys(options).map(item=><button key={item} className={platform===item?'chip active':'chip'} onClick={()=>{setPlatform(item);setFormat(options[item][0].id)}}>{item}</button>)}</div><div className="format-picker">{options[platform].map(item=><button key={item.id} className={format===item.id?'format-option active':'format-option'} onClick={()=>setFormat(item.id)}><strong>{item.label}</strong><small>{item.id}</small></button>)}</div><button className="button primary" onClick={create} disabled={busy}><Plus size={15}/>{busy?'Creating…':'Create content'}</button></div></ViewportBackdrop>;
}

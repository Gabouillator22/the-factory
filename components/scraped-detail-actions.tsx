'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

export default function ScrapedDetailActions({id,defaultTitle,analyzed}: {id:string;url?:string|null;defaultTitle:string;analyzed:boolean}) {
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [title,setTitle]=useState(defaultTitle);
  const [createdId,setCreatedId]=useState<string|null>(null);
  async function convert() {
    setBusy(true);
    try {
      const response=await fetch(`/api/scraped/${id}/to-idea`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title})});
      const raw=await response.text();
      let result:any={};
      try { result=JSON.parse(raw); } catch { throw new Error(response.ok ? 'The server returned an invalid response. Please retry.' : `The server is temporarily unavailable (${response.status}). Please retry.`); }
      if(!response.ok) throw new Error(result.error || 'Could not create pillar');
      toast.success(result.existing ? 'Existing pillar linked' : 'Pillar created and linked');
      setCreatedId(result.pillar.id);
      router.refresh();
    } catch(error) { toast.error(error instanceof Error ? error.message : 'Could not create pillar'); }
    finally { setBusy(false); }
  }
  return <div className="action-stack"><label className="muted" htmlFor="pillar-title">Pillar title</label><input id="pillar-title" value={title} onChange={(event)=>setTitle(event.target.value)} placeholder="Rewrite as a pillar title" aria-label="Pillar title"/><button className="button primary" disabled={busy||!title.trim()||!analyzed} onClick={convert}>{busy?'Creating…':analyzed?'Turn into a pillar':'Analyze before creating a pillar'}</button>{!analyzed&&<small className="muted">The AI analysis gate must be completed first.</small>}{createdId&&<Link className="button primary" href={`/pillars/${createdId}`}>Open created pillar ↗</Link>}</div>;
}

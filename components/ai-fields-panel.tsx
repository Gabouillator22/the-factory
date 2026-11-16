'use client';
import useSWR from 'swr';
import { useState } from 'react';
import { toast } from 'sonner';
import { GlassCard } from './ui';
import AiCharging from './ui/ai-charging';
const fetcher=(url:string)=>fetch(url).then(r=>r.json());
export default function AiFieldsPanel({entity,entityId}:{entity:string;entityId:string}){
 const {data:fields}=useSWR(`/api/ai-fields?entity=${entity}`,fetcher); const {data:values,mutate}=useSWR(`/api/ai-fields/values?entity=${entity}&ids=${entityId}`,fetcher); const [busy,setBusy]=useState<string|null>(null);
 if(!fields||!values)return <GlassCard><p className="muted">Loading AI fields…</p></GlassCard>;
 const map:any=new Map((values as any[]).map((v:any)=>[v.fieldId,v]));
 async function run(fieldId:string){setBusy(fieldId);try{const r=await fetch('/api/ai-fields/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fieldId,entityIds:[entityId]})});const j=await r.json();if(!r.ok)throw new Error(j.error||'AI field failed');await mutate();toast.success('AI field computed')}catch(error){toast.error(error instanceof Error?error.message:'AI field failed')}finally{setBusy(null)}}
 return <GlassCard className="ai-fields-panel"><div className="section-head"><div><p className="eyebrow">AI FIELDS</p><h2>Computed intelligence</h2></div><span className="muted">Run fields from this record</span></div><div className="ai-field-list">{fields.map((field:any)=>{const value=map.get(field.id);return <div className="ai-field-row" key={field.id}><div><strong>{field.label}</strong><small>{value?.computedAt?new Date(value.computedAt).toLocaleDateString('en-US'):'Not computed'}</small></div><AiCharging active={busy===field.id} label="Computing" className="ai-charge-block ai-field-value">{value?.value==null?<span className="muted">Not computed</span>:typeof value.value==='object'?<pre>{JSON.stringify(value.value,null,2)}</pre>:<span>{String(value.value)}</span>}</AiCharging><button className="button button-sm" onClick={()=>run(field.id)} disabled={busy===field.id}>{busy===field.id?'Running…':'Run'}</button></div>})}</div></GlassCard>
}

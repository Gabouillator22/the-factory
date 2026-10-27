'use client';
import useSWR from 'swr';
import { FactoryShell } from '../../../components/factory-shell';
import { Breadcrumbs } from '../../../components/breadcrumbs';
import { GlassCard, Skeleton } from '../../../components/ui';
const fetcher=(url:string)=>fetch(url).then(r=>r.json());
export default function Page(){const {data}=useSWR('/api/ai-fields',fetcher);if(!data)return <FactoryShell><Skeleton/></FactoryShell>;const groups=data.reduce((acc:any,item:any)=>{(acc[item.entity]??=[]).push(item);return acc},{});return <FactoryShell><Breadcrumbs items={[{label:'Settings',href:'/settings'},{label:'AI fields'}]}/><div className="page-head"><div><p className="eyebrow">AI CONTROL PLANE</p><h1>AI fields</h1><p className="muted">Airtable-style intelligence fields for every record.</p></div></div><div className="cards-grid">{Object.entries(groups).map(([entity,fields]:any)=><GlassCard key={entity}><p className="eyebrow">{entity.replace('_',' ')}</p><h2>{fields.length} fields</h2>{fields.map((field:any)=><div className="learning-row" key={field.id}><span><strong>{field.label}</strong><small>{field.outputType} · {field.model}</small></span><span>{field.active?'Active':'Disabled'}</span></div>)}</GlassCard>)}</div></FactoryShell>}

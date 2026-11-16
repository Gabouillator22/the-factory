'use client';
import { Select } from './ui/select'; import useSWR from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowDown, ArrowUp, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Breadcrumbs } from './breadcrumbs';
import { EmptyState, Skeleton } from './ui';
import { displayTitle } from '../lib/display';
import CreatorIntelligenceActions from './creator-intelligence-actions';

type Post = { id:string; title:string|null; hookText?:string|null; platform:string; views:number|null; likes:number|null; comments:number|null; publishedAt:string|null; transcript:{text:string|null}|null };
const fetcher = async (url:string) => { const r=await fetch(url); if(!r.ok) throw new Error('Could not load competitor data'); return r.json(); };
const platforms = ['instagram','youtube','linkedin','x','tiktok'];
const colors:Record<string,string> = {instagram:'var(--ui-color-e9609e)',youtube:'var(--ui-color-f15b63)',linkedin:'var(--ui-color-4a9be7)',x:'var(--ui-color-cbd5e1)',tiktok:'var(--ui-color-38d9c9)'};
const tooltipStyle = {background:'var(--ui-color-10141c)',border:'1px solid var(--ui-color-313744)',borderRadius:10};
const compact = (n:number) => Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(n);

function Chart({title,subtitle,rows,color='var(--ui-color-4a9be7)',platformColors=false}:{title:string;subtitle:string;rows:{name:string;count:number}[];color?:string;platformColors?:boolean}) {
  const hasData=rows.some(row=>row.count>0);
  return <section className="glass competitor-chart"><p className="eyebrow">{subtitle}</p><h2>{title}</h2>{hasData ? <div className="competitor-chart-body"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{top:8,right:10,left:-18,bottom:0}}><CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false}/><XAxis dataKey="name" tick={{fill:'var(--ui-color-a1a8b6)',fontSize:11}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:'var(--ui-color-777f90)',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip cursor={{fill:'rgba(255,255,255,.04)'}} contentStyle={tooltipStyle}/><Bar dataKey="count" name="Posts" radius={[5,5,0,0]}>{rows.map(row=><Cell key={row.name} fill={platformColors ? colors[row.name.toLowerCase()] || color : color}/>)}</Bar></BarChart></ResponsiveContainer></div> : <div className="competitor-chart-empty">No data for this selection</div>}</section>;
}

function distribution(posts:Post[],key:'views'|'likes') {
  const bounds = key==='views' ? [10000,50000,100000] : [500,2000,5000];
  const labels = key==='views' ? ['<10k','10–50k','50–100k','100k+'] : ['<500','500–2k','2–5k','5k+'];
  const rows=labels.map(name=>({name,count:0}));
  for(const post of posts) { const n=post[key]; if(n == null) continue; const index=bounds.findIndex(limit=>n<limit); rows[index<0?3:index].count++; }
  return rows;
}

function RangeFilter({label,min,max,onMin,onMax}:{label:string;min:string;max:string;onMin:(v:string)=>void;onMax:(v:string)=>void}) {
  return <details className="metric-filter"><summary><SlidersHorizontal size={14}/>{label}{(min||max) && <span className="filter-indicator"/>}</summary><div className="metric-filter-popover"><strong>{label} range</strong><label>Minimum<input type="number" min="0" value={min} onChange={e=>onMin(e.target.value)} placeholder="No minimum"/></label><label>Maximum<input type="number" min="0" value={max} onChange={e=>onMax(e.target.value)} placeholder="No maximum"/></label><button className="text-link" onClick={()=>{onMin('');onMax('')}}>Clear range</button></div></details>;
}

export default function CompetitorsDashboard() {
  const router=useRouter(); const params=useSearchParams();
  const creator=params.get('creator') || ''; const platform=params.get('platform') || '';
  const transcript=params.get('transcript') || ''; const query=params.get('q') || '';
  const sort=params.get('sort') || 'views'; const direction=params.get('direction') || 'desc';
  const [page,setPage]=useState(1); const [minViews,setMinViews]=useState(''); const [maxViews,setMaxViews]=useState('');
  const [minLikes,setMinLikes]=useState(''); const [maxLikes,setMaxLikes]=useState('');
  const [aiBusy,setAiBusy]=useState(false); const [aiResult,setAiResult]=useState<any>(null);
  const {data,isLoading,error}=useSWR(`/api/competitor-dashboard?creator=${encodeURIComponent(creator)}&platform=${encodeURIComponent(platform)}&transcript=${encodeURIComponent(transcript)}&q=${encodeURIComponent(query)}&sort=${encodeURIComponent(sort)}&direction=${encodeURIComponent(direction)}`,fetcher,{keepPreviousData:true});
  if(error) return <div className="glass"><h2>Could not load competitor data</h2><p className="muted">Please refresh and try again.</p></div>;
  if(!data || isLoading) return <Skeleton/>;
  function set(key:string,value:string){setPage(1);const next=new URLSearchParams(params.toString());if(value)next.set(key,value);else next.delete(key);router.replace(`/competitors?${next}`,{scroll:false});}
  function sortBy(field:string){setPage(1);const next=new URLSearchParams(params.toString());next.set('sort',field);next.set('direction',sort===field && direction==='desc'?'asc':'desc');router.replace(`/competitors?${next}`,{scroll:false});}
  function inRange(value:number|null,min:string,max:string){if(!min&&!max)return true;if(value==null)return false;return (!min||value>=Number(min))&&(!max||value<=Number(max));}
  const posts:Post[]=data.posts.filter((post:Post)=>inRange(post.views,minViews,maxViews)&&inRange(post.likes,minLikes,maxLikes));
  const selected=data.selected; const pages=Math.max(1,Math.ceil(posts.length/25));const currentPage=Math.min(page,pages);
  const total=(key:'views'|'likes'|'comments')=>posts.reduce((sum,post)=>sum+(post[key]??0),0);
  const withTranscript=posts.filter(post=>!!post.transcript?.text?.trim()).length;
  const byPlatform=platforms.map(name=>({name,count:posts.filter(post=>post.platform===name).length})).filter(row=>row.count);
  function sortHeader(field:string,label:string) { return <button className={`sort-header ${sort===field?'active':''}`} onClick={()=>sortBy(field)} aria-label={`Sort by ${label}`}>{label}{sort===field && (direction==='asc'?<ArrowUp size={13}/>:<ArrowDown size={13}/>)}</button>; }
  return <div className="competitor-dashboard">
    <Breadcrumbs items={[{label:'Cockpit',href:'/'},{label:'Ideation',href:'/idees'},{label:'Competitors'}]}/>
    <div className="competitor-header"><div><p className="eyebrow">IDEATION / RESEARCH</p><h1>Competitor intelligence</h1><p className="muted">Explore imported content, find winning patterns, and open any post for its full context.</p></div><div className="competitor-header-actions"><label className="creator-select-label">CREATOR<Select aria-label="Select creator" value={selected?.id || ''} onChange={e=>{setMinViews('');setMaxViews('');setMinLikes('');setMaxLikes('');set('creator',e.target.value)}}>{data.competitors.map((item:any)=><option key={item.id} value={item.id}>{item.name || 'Unknown creator'}</option>)}</Select></label>{selected&&<CreatorIntelligenceActions competitorId={selected.id}/>}</div></div>
    <section className="competitor-toolbar"><div className="platform-filters"><button className={`platform-filter ${!platform?'active':''}`} onClick={()=>set('platform','')}>All platforms</button>{platforms.map(item=><button key={item} className={`platform-filter ${platform===item?'active':''}`} style={{'--platform-color':colors[item]} as React.CSSProperties} onClick={()=>set('platform',platform===item?'':item)}><i/>{item}</button>)}</div><div className="competitor-filter-row"><label className="competitor-search"><Search size={16}/><input value={query} onChange={e=>set('q',e.target.value)} placeholder="Search posts, captions, transcripts…" aria-label="Search posts"/></label><Select aria-label="Filter transcripts" value={transcript} onChange={e=>set('transcript',e.target.value)}><option value="">All transcripts</option><option value="yes">With transcript</option><option value="no">Without transcript</option></Select><RangeFilter label="Views" min={minViews} max={maxViews} onMin={v=>{setMinViews(v);setPage(1)}} onMax={v=>{setMaxViews(v);setPage(1)}}/><RangeFilter label="Likes" min={minLikes} max={maxLikes} onMin={v=>{setMinLikes(v);setPage(1)}} onMax={v=>{setMaxLikes(v);setPage(1)}}/><button className="button ai-search-button" disabled={!query||aiBusy} onClick={async()=>{setAiBusy(true);try{const r=await fetch('/api/agents/search-transcripts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({competitorId:selected?.id,query})});const result=await r.json();setAiResult(r.ok?result:{error:result.error || 'Search failed'});}catch{setAiResult({error:'Search failed'});}finally{setAiBusy(false)}}}><Sparkles size={14}/>{aiBusy?'Searching…':'Ask AI'}</button><span className="result-count">{posts.length} results</span></div></section>
    {aiResult&&<section className="glass transcript-ai-result"><div className="section-head"><h2>AI transcript search</h2><button className="button" onClick={()=>setAiResult(null)}>Close</button></div><p className="detail-copy">{aiResult.error||aiResult.summary||'No summary returned.'}</p>{aiResult.patterns?.length>0&&<ul>{aiResult.patterns.map((p:string)=><li key={p}>{p}</li>)}</ul>}</section>}
    {!selected ? <EmptyState title="No competitors found" message="Import creators and scraped posts to use this dashboard."/> : <>
      <div className="competitor-kpis">{[{label:'Posts',value:posts.length,color:'var(--ui-color-65a7ff)'},{label:'With transcript',value:withTranscript,color:'var(--ui-color-47d6b5)'},{label:'Total views',value:total('views'),color:'var(--ui-color-ed719c)'},{label:'Total likes',value:total('likes'),color:'var(--ui-color-bda0ff)'},{label:'Total comments',value:total('comments'),color:'var(--ui-color-f0ae62)'}].map(item=><div className="competitor-kpi" key={item.label} style={{'--kpi-color':item.color} as React.CSSProperties}><span>{item.label}</span><strong>{item.value.toLocaleString('en-US')}</strong></div>)}</div>
      <div className="competitor-charts"><Chart title="Content by platform" subtitle="DISTRIBUTION" rows={byPlatform} platformColors/><Chart title="Views per post" subtitle="REACH DISTRIBUTION · KNOWN VALUES" rows={distribution(posts,'views')} color="var(--ui-color-ec6e9f)"/><Chart title="Likes per post" subtitle="ENGAGEMENT DISTRIBUTION · KNOWN VALUES" rows={distribution(posts,'likes')} color="var(--ui-color-a987f5)"/><Chart title="Transcript coverage" subtitle="CONTENT STATUS" rows={[{name:'Available',count:withTranscript},{name:'Missing',count:posts.length-withTranscript}]} color="var(--ui-color-42cfb1)"/></div>
      <section className="glass competitor-table-card"><div className="section-head"><div><p className="eyebrow">CONTENT LIBRARY</p><h2>{selected.name || 'Creator'} posts</h2><p className="muted">Click a post to view its transcript, details, and original content.</p></div><span className="result-count">{posts.length} posts</span></div>{!posts.length?<EmptyState title="No content matches these filters" message="Try changing the platform, transcript, or metric filters."/>:<><div className="table-wrap"><table className="competitor-table"><thead><tr><th>Post</th><th>Platform</th><th>{sortHeader('views','Views')}</th><th>{sortHeader('likes','Likes')}</th><th>Comments</th><th>{sortHeader('publishedAt','Published')}</th><th>Transcript</th></tr></thead><tbody>{posts.slice((currentPage-1)*25,currentPage*25).map(post=><tr key={post.id} onClick={()=>router.push(`/scraped/${post.id}`)}><td><Link href={`/scraped/${post.id}`}>{displayTitle(post)}</Link></td><td><span className="platform-badge" style={{'--platform-color':colors[post.platform]||'var(--ui-color-a1a8b6)'} as React.CSSProperties}><i/>{post.platform}</span></td><td>{post.views==null?'—':post.views.toLocaleString('en-US')}</td><td>{post.likes==null?'—':post.likes.toLocaleString('en-US')}</td><td>{post.comments==null?'—':post.comments.toLocaleString('en-US')}</td><td>{post.publishedAt?new Date(post.publishedAt).toLocaleDateString('en-US'):'—'}</td><td><span className={post.transcript?.text?.trim()?'transcript-badge available':'transcript-badge'}>{post.transcript?.text?.trim()?'Available':'Missing'}</span></td></tr>)}</tbody></table></div><div className="pagination-controls"><button className="button" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Previous</button><span className="muted">Page {currentPage} of {pages} · {compact(posts.length)} posts</span><button className="button" disabled={currentPage===pages} onClick={()=>setPage(currentPage+1)}>Next</button></div></>}</section>
    </>}
  </div>;
}


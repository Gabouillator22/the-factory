'use client';
import useSWR from 'swr';
import { FactoryShell } from '../../components/factory-shell';
import { Breadcrumbs } from '../../components/ui/breadcrumbs';
import { GlassCard, Skeleton } from '../../components/ui';
const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function Page() { const { data, mutate } = useSWR('/api/learnings', fetcher); if (!data) return <FactoryShell><Skeleton /></FactoryShell>; return <FactoryShell><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Learnings' }]} /><div className="page-head"><div><p className="eyebrow">FEEDBACK LOOP</p><h1>Learnings</h1><p className="muted">Performance patterns injected into future generations.</p></div><button className="button primary" onClick={async () => { await fetch('/api/agents/learnings-update', { method: 'POST' }); mutate(); }}>Refresh with AI</button></div><GlassCard><p className="muted">Updated {data.updated_at ? new Date(data.updated_at).toLocaleString('en-US') : 'not yet'}</p>{(data.patterns || []).map((pattern: any, index: number) => <div className="learning-row" key={index}><strong>{pattern.observation}</strong><span>{Math.round((pattern.confidence || 0) * 100)}% confidence · {(pattern.applies_to || []).join(', ')}</span></div>)}</GlassCard></FactoryShell>; }

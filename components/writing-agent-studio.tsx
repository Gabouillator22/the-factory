'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { GlassCard, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((response) => response.json());

export default function WritingAgentStudio({ selectedName }: { selectedName?: string }) {
  const router = useRouter();
  const { data, mutate } = useSWR('/api/agents/writers', fetcher);
  const [draft, setDraft] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [creating, setCreating] = useState(false);
  if (!data) return <Skeleton />;
  const selected = data.agents.find((agent: any) => agent.name === selectedName) || data.agents[0];
  const prompt = draft ?? selected?.prompt ?? '';
  async function save() {
    const response = await fetch('/api/agents/writers', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: selected.name, prompt, modelId: selected.binding?.modelId }) });
    if (!response.ok) return toast.error('Could not save agent');
    setDraft(null); await mutate(); toast.success('Agent prompt saved');
  }
  async function create() {
    setCreating(true);
    const response = await fetch('/api/agents/writers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: newName, prompt: newPrompt }) });
    const result = await response.json(); setCreating(false);
    if (!response.ok) return toast.error(result.error || 'Could not create agent');
    setNewName(''); setNewPrompt(''); await mutate(); router.push(`/agents/writers/${result.agent.name}`); toast.success('Writing agent created');
  }
  return <>
    <div className="page-head"><div><p className="eyebrow">WRITING AGENTS</p><h1>Writing agent studio</h1><p className="muted">Open, edit, and create the agents used to write each format.</p></div><div className="top-actions"><Link className="button" href="/settings/ai">Models & providers ↗</Link></div></div>
    <div className="writing-agent-layout"><GlassCard><p className="eyebrow">AGENTS</p><div className="writing-agent-list">{data.agents.map((agent: any) => <Link className={agent.name === selected.name ? 'writing-agent-item active' : 'writing-agent-item'} href={`/agents/writers/${agent.name}`} key={agent.name}><strong>{agent.role || agent.name}</strong><small>{agent.binding?.model?.provider?.displayName || 'No provider'} · {agent.binding?.model?.displayName || 'Unbound'}</small></Link>)}</div></GlassCard><GlassCard><div className="section-head"><div><p className="eyebrow">AGENT PROMPT</p><h2>{selected.role || selected.name}</h2><p className="muted">Core layers are assembled automatically. Gabriel’s instructions are additive.</p></div><span className="status posted">{selected.status}</span></div><label className="eyebrow">ASSEMBLED LAYERS (READ ONLY)</label><textarea className="prompt-editor writing-agent-prompt" value={selected.assembledPrompt || ''} readOnly /><label className="eyebrow">EXTRA INSTRUCTIONS FROM GABRIEL</label><textarea className="prompt-editor writing-agent-prompt" value={prompt} onChange={(event) => setDraft(event.target.value)} placeholder="Add instructions specific to this agent…" /><div className="script-footer"><span>{selected.binding?.model?.displayName || 'No model bound'}</span><button className="button primary" onClick={save}>Save additive instructions</button></div></GlassCard></div>
    <GlassCard><div className="section-head"><div><p className="eyebrow">NEW WRITER</p><h2>Add an agent</h2><p className="muted">Example: Design Carousel. It will appear in the content writer selector.</p></div></div><div className="new-agent-form"><input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Agent name" /><textarea value={newPrompt} onChange={(event) => setNewPrompt(event.target.value)} placeholder="Paste the fixed writing prompt…" /><button className="button primary" disabled={creating || !newName.trim() || !newPrompt.trim()} onClick={create}>{creating ? 'Creating…' : 'Create writing agent'}</button></div></GlassCard>
  </>;
}

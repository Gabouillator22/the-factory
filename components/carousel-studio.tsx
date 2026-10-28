"use client";
import { Select } from './ui/select'; import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { FactoryShell } from './factory-shell';
import { GlassCard, Skeleton } from './ui';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const stages = ['intake', 'strategy', 'copy', 'visuals', 'prompts', 'generation', 'qa', 'export'];

export function CarouselStudio({ id }: { id: string }) {
  const { data, mutate } = useSWR(`/api/carousels/${id}`, fetcher);
  const { data: runs, mutate: mutateRuns } = useSWR(`/api/virale/carousel/runs?carouselId=${id}`, fetcher);
  const [selected, setSelected] = useState(0);
  const [chat, setChat] = useState('');
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [mode, setMode] = useState<'gated-production' | 'autopilot-draft'>('gated-production');
  const [busy, setBusy] = useState(false);
  const slide = data?.slides?.[selected];
  const run = runs?.[0];
  const currentStage = run?.stage || 'intake';
  const stageIndex = stages.indexOf(currentStage);
  const statusLabel = run?.status === 'waiting_approval' ? 'AWAITING APPROVAL' : run?.status?.replace('_', ' ').toUpperCase() || 'NO RUN';
  const currentVersion = useMemo(() => slide?.versions?.[0], [slide]);

  if (!data) return <Skeleton />;

  async function execute(runId: string) { await fetch(`/api/virale/carousel/runs/${runId}/execute`, { method: 'POST' }); await mutateRuns(); await mutate(); }
  async function createRun() {
    setBusy(true);
    const response = await fetch('/api/virale/carousel/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ carouselId: id, mode, slideCount: Math.max(1, Math.min(10, data.slides.length || 7)), aspect: '4:5', imageProvider: 'mock' }) });
    const created = await response.json();
    if (created.id) await execute(created.id);
    setBusy(false);
  }
  async function runAction(action: string) { if (!run) return; setBusy(true); await fetch(`/api/virale/carousel/runs/${run.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) }); if (action === 'approve' || action === 'advance') await execute(run.id); await mutateRuns(); setBusy(false); }
  async function sendChat() {
    const content = chat.trim(); if (!content) return; setChat(''); setMessages((old) => [...old, { role: 'user', content }]);
    const response = await fetch('/api/virale/carousel/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ carouselId: id, content }) });
    if (!response.body) return;
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''; let assistant = '';
    while (true) { const { value, done } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true }); const chunks = buffer.split('\n\n'); buffer = chunks.pop() || ''; for (const chunk of chunks) { const line = chunk.split('\n').find((item) => item.startsWith('data: ')); if (!line) continue; try { const payload = JSON.parse(line.slice(6)); if (payload.text) assistant += payload.text; } catch {} } }
    setMessages((old) => [...old, { role: 'assistant', content: assistant || 'The director could not respond.' }]);
  }
  async function saveSlide(values: Record<string, string>) { if (!slide) return; await fetch(`/api/virale/carousel/slides/${slide.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) }); await mutate(); }

  return <>
    <div className="studio-shell">
      <section className="studio-chat glass-card">
        <div className="section-head"><div><p className="eyebrow">CAROUSEL DIRECTOR</p><h2>Co-create live</h2></div><span className="studio-live"><i /> LIVE</span></div>
        <div className="studio-messages">{messages.length === 0 && <p className="muted">Ask for a sharper hook, a different reference direction, or a change to slide 3 while the run is moving.</p>}{messages.map((message, index) => <div key={index} className={`studio-message ${message.role}`}><small>{message.role === 'user' ? 'YOU' : 'DIRECTOR'}</small><p>{message.content}</p></div>)}</div>
        <div className="studio-composer"><textarea value={chat} onChange={(event) => setChat(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendChat(); } }} placeholder="Tell the director what to change…" /><button className="button primary" onClick={() => void sendChat()}>Send</button></div>
      </section>
      <section className="studio-canvas">
        <div className="page-head"><div><p className="eyebrow">STUDIO / {data.archetype || 'CAROUSEL'}</p><h1>{data.title}</h1></div><div className="top-actions"><span className={`status ${run?.status === 'waiting_approval' ? 'scheduled' : ''}`}>{statusLabel}</span>{run ? <><button className="button" disabled={busy} onClick={() => void runAction(run.status === 'paused' ? 'advance' : 'pause')}>{run.status === 'paused' ? 'Resume' : 'Pause'}</button>{!['waiting_approval', 'complete', 'cancelled'].includes(run.status) && <button className="button primary" disabled={busy} onClick={() => void runAction('advance')}>Run stage</button>}</> : <><Select className="studio-select" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="gated-production">Gated production</option><option value="autopilot-draft">Autopilot draft</option></Select><button className="button primary" disabled={busy} onClick={() => void createRun()}>Start run</button></>}</div></div>
        <div className="studio-progress">{stages.map((stage, index) => <div key={stage} className={index < stageIndex ? 'done' : index === stageIndex ? 'current' : ''}><b>{index + 1}</b><span>{stage}</span></div>)}</div>
        <div className="studio-hero"><div className="studio-preview"><div className="studio-preview-top"><span>SLIDE {(selected + 1).toString().padStart(2, '0')}</span><span>{data.aspect || '4:5'} · {slide?.mode || 'model-rendered'}</span></div><div className="studio-poster"><small>{slide?.beat || 'hook'}</small><h2>{slide?.headline || 'Your next idea starts here.'}</h2><p>{slide?.body || 'Generate a strategy to see the approved copy and visual system.'}</p><span className="studio-poster-mark">{slide?.status || 'DRAFT'}</span></div></div></div>
        <div className="studio-filmstrip">{data.slides.map((item: any, index: number) => <button key={item.id} className={index === selected ? 'active' : ''} onClick={() => setSelected(index)}><b>{String(index + 1).padStart(2, '0')}</b><span>{item.headline || 'Untitled slide'}</span><small>{item.status || 'draft'}</small></button>)}</div>
        {run?.status === 'waiting_approval' && <div className="studio-gate glass-card"><div><p className="eyebrow">GATE · {currentStage.toUpperCase()}</p><strong>The run is waiting for your approval.</strong><p className="muted">Review the current artifact, then approve or request changes. No image generation happens before copy and visual approval.</p></div><div className="top-actions"><button className="button" onClick={() => void runAction('request_changes')}>Request changes</button><button className="button primary" onClick={() => void runAction('approve')}>Approve stage</button></div></div>}
      </section>
      <aside className="studio-inspector">
        <div className="section-head"><div><p className="eyebrow">INSPECTOR</p><h2>Slide {selected + 1}</h2></div><span className="studio-lock">{slide?.locked ? 'LOCKED' : 'EDITABLE'}</span></div>
        <label className="eyebrow">HEADLINE<input defaultValue={slide?.headline || ''} onBlur={(event) => void saveSlide({ headline: event.target.value })} /></label>
        <label className="eyebrow">BODY COPY<textarea defaultValue={slide?.body || ''} onBlur={(event) => void saveSlide({ body: event.target.value })} /></label>
        <div className="inspector-block"><p className="eyebrow">VERSION</p><strong>v{currentVersion?.version || 1}</strong><p className="muted">Every edit is saved as a reversible SlideVersion.</p></div>
        <div className="inspector-block"><p className="eyebrow">RUN SETTINGS</p><div className="inspector-row"><span>Mode</span><b>{run?.mode || '—'}</b></div><div className="inspector-row"><span>Provider</span><b>{run?.settings?.imageProvider || '—'}</b></div><div className="inspector-row"><span>Credits</span><b>{run?.creditsSpent || 0}</b></div></div>
      </aside>
    </div>
  </>;
}

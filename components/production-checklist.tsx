'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Check, Circle, ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const labels: Record<string, string> = { backlog: 'To do', in_progress: 'In progress', blocked: 'Blocked', done: 'Done', skipped: 'Skipped' };

export default function ProductionChecklist({ pieceId }: { pieceId: string }) {
  const url = `/api/pieces/${pieceId}/tasks`;
  const { data, mutate, isLoading } = useSWR(url, fetcher);
  const [busy, setBusy] = useState(false);
  const tasks = data?.tasks || [];

  async function seed() {
    setBusy(true);
    try {
      const response = await fetch(url, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not prepare checklist');
      await mutate(result, false);
      toast.success('Production checklist is ready');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not prepare checklist'); }
    finally { setBusy(false); }
  }

  async function toggle(task: any) {
    const status = task.status === 'done' ? 'backlog' : 'done';
    await mutate({ ...data, tasks: tasks.map((item: any) => item.id === task.id ? { ...item, status } : item) }, false);
    const response = await fetch(url, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ taskId: task.id, status }) });
    if (!response.ok) { await mutate(); toast.error('Could not save checklist change'); }
  }

  const done = tasks.filter((task: any) => task.status === 'done').length;
  return <section className="glass-card production-checklist" id="production-checklist">
    <div className="section-head"><div><p className="eyebrow">MAKE IT</p><h2>Production checklist</h2><p className="muted">A private, per-piece checklist. Nothing here publishes automatically.</p></div>{tasks.length > 0 && <span className="checklist-count">{done}/{tasks.length} complete</span>}</div>
    {isLoading ? <p className="muted">Loading production tasks…</p> : !tasks.length ? <div className="checklist-empty"><p>Keep the handoff clear: footage, edit, review, finish, captions, export, publish-ready.</p><button className="button" onClick={seed} disabled={busy}><ClipboardCheck size={15}/>{busy ? 'Preparing…' : 'Prepare editing checklist'}</button></div> : <div className="checklist-items">{tasks.map((task: any) => <button key={task.id} className={`checklist-item ${task.status === 'done' ? 'is-done' : ''}`} onClick={() => toggle(task)} aria-label={`${task.status === 'done' ? 'Reopen' : 'Complete'} ${task.title}`}><span className="checklist-check">{task.status === 'done' ? <Check size={14}/> : <Circle size={14}/>}</span><span className="checklist-task-title">{task.title}</span><small>{labels[task.status] || task.status}</small></button>)}</div>}
  </section>;
}

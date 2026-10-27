'use client';
import { useState } from 'react';
import { toast } from 'sonner';

const fields = [{ key: 'coreBelief', label: 'Angle' }, { key: 'who', label: 'Who' }, { key: 'pain', label: 'Pain' }, { key: 'why', label: 'Why' }];
export default function CoreIdeaCard({ id, values }: { id: string; values: Record<string, string | null> }) {
  const [draft, setDraft] = useState(values);
  const [editing, setEditing] = useState<string | null>(null);
  async function save(key: string) { setEditing(null); const response = await fetch(`/api/ideas/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [key]: draft[key] || null }) }); if (!response.ok) return toast.error('Could not save field'); toast.success(`${fields.find((field) => field.key === key)?.label} saved`); }
  return <section className="glass-card core-idea-card"><div className="section-head"><div><p className="eyebrow">CORE IDEA</p><h2>Validate the pillar before producing</h2></div></div><div className="core-idea-grid">{fields.map((field) => <div className="core-idea-field" key={field.key}><span className="eyebrow">{field.label}</span>{editing === field.key ? <textarea autoFocus value={draft[field.key] || ''} onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })} onBlur={() => save(field.key)} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(field.key); }} /> : <button className="inline-edit" onClick={() => setEditing(field.key)}>{draft[field.key]?.trim() || 'Not defined'}<small>Click to edit</small></button>}</div>)}</div></section>;
}

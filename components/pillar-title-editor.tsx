'use client';

import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export default function PillarTitleEditor({ id, initialTitle }: { id: string; initialTitle: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialTitle);
  const [saving, setSaving] = useState(false);

  async function save() {
    const title = value.trim();
    if (!title) return toast.error('A pillar name is required');
    setSaving(true);
    try {
      const response = await fetch(`/api/pillars/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save the pillar name');
      setValue(title); setEditing(false); toast.success('Pillar name saved'); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save the pillar name'); }
    finally { setSaving(false); }
  }

  if (!editing) return <div className="pillar-title-display"><h1>{value}</h1><button className="icon-button" type="button" onClick={() => setEditing(true)} aria-label="Edit pillar name" title="Edit pillar name"><Pencil size={15} /></button></div>;
  return <div className="pillar-title-editor"><input autoFocus value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void save(); if (event.key === 'Escape') { setValue(initialTitle); setEditing(false); } }} aria-label="Pillar name" /><button className="icon-button" type="button" onClick={() => void save()} disabled={saving} aria-label="Save pillar name"><Check size={15} /></button><button className="icon-button" type="button" onClick={() => { setValue(initialTitle); setEditing(false); }} disabled={saving} aria-label="Cancel pillar name edit"><X size={15} /></button></div>;
}

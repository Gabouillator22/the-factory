'use client';

import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export default function PieceTitleEditor({ id, initialTitle }: { id: string; initialTitle: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialTitle);
  const [saving, setSaving] = useState(false);

  async function save() {
    const title = value.trim();
    if (!title) {
      toast.error('A content title is required');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/pieces/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save the title');
      setValue(title);
      setEditing(false);
      toast.success('Content title saved');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the title');
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="piece-title-display">
        <h1>{value}</h1>
        <button className="icon-button" type="button" onClick={() => setEditing(true)} aria-label="Edit content title" title="Edit title">
          <Pencil size={15} />
        </button>
      </div>
    );
  }

  return (
    <div className="piece-title-editor">
      <input
        autoFocus
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void save();
          if (event.key === 'Escape') { setValue(initialTitle); setEditing(false); }
        }}
        aria-label="Content title"
      />
      <button className="icon-button" type="button" onClick={() => void save()} disabled={saving} aria-label="Save title">
        <Check size={15} />
      </button>
      <button className="icon-button" type="button" onClick={() => { setValue(initialTitle); setEditing(false); }} disabled={saving} aria-label="Cancel title edit">
        <X size={15} />
      </button>
    </div>
  );
}

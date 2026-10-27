'use client';

import { useState } from 'react';
import { Archive, MoreHorizontal, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Entity = 'piece' | 'pillar' | 'idea' | 'scraped';
export default function MoreActionsMenu({ entity, id, returnHref, label }: { entity: Entity; id: string; returnHref: string; label: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<'archive' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  async function confirmAction() {
    setBusy(true);
    try {
      const path = entity === 'scraped' ? 'scraped' : `${entity}s`;
      const response = await fetch(`/api/${path}/${id}/archive`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Could not archive ${label.toLowerCase()}`);
      toast.success(`${label} archived`);
      router.push(returnHref);
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : `Could not archive ${label.toLowerCase()}`); setBusy(false); }
  }
  return <div className="more-actions">
    <button className="icon-button" type="button" aria-label={`More actions for ${label}`} title="More actions" onClick={() => setOpen((value) => !value)}><MoreHorizontal size={18} /></button>
    {open && <div className="more-actions-popover"><button type="button" onClick={() => { setOpen(false); setConfirming('archive'); }}><Archive size={14} /> Archive</button><button type="button" className="danger" onClick={() => { setOpen(false); setConfirming('delete'); }}><Trash2 size={14} /> Delete</button></div>}
    {confirming && <div className="confirm-backdrop" role="presentation" onMouseDown={() => !busy && setConfirming(null)}><section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(event) => event.stopPropagation()}><button className="confirm-close" type="button" onClick={() => setConfirming(null)} disabled={busy} aria-label="Close confirmation"><X size={16} /></button><p className="eyebrow">CONFIRM ACTION</p><h2 id="confirm-title">{confirming === 'delete' ? `Delete this ${label.toLowerCase()}?` : `Archive this ${label.toLowerCase()}?`}</h2><p className="muted">It will disappear from active views but remain safely retained in the database.</p><div className="confirm-actions"><button className="button" type="button" onClick={() => setConfirming(null)} disabled={busy}>Cancel</button><button className={`button ${confirming === 'delete' ? 'danger-button' : 'primary'}`} type="button" onClick={() => void confirmAction()} disabled={busy}>{busy ? 'Saving…' : confirming === 'delete' ? 'Delete' : 'Archive'}</button></div></section></div>}
  </div>;
}

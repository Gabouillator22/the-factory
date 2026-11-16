"use client";
import { useEffect, useMemo, useState } from "react";
import { Root as Dialog, Portal, Overlay, Close, Content, Description, Title } from "@radix-ui/react-dialog";

export type CtaItem = { id: string; name: string; kind?: string; keyword?: string | null; text?: string | null; promise?: string | null; resource?: { id: string; name: string; description?: string } | null; usesCount?: number };

export const CTA_KINDS: Array<{ value: string; label: string; needsResource: boolean; hint: string }> = [
  { value: "comment_keyword", label: "Comment a keyword", needsResource: true, hint: "\"Comment X and I'll send you the Y.\" Classic reel CTA. Needs a keyword and a resource to deliver when they comment it." },
  { value: "value_asset", label: "Send a resource", needsResource: true, hint: "Promises a concrete asset (PDF, template, checklist, guide) tied to a keyword. Same delivery mechanic as a comment CTA." },
  { value: "dm", label: "DM a word", needsResource: true, hint: "Same idea as a comment CTA, but asks for a DM instead of a public comment. Needs a keyword and a resource." },
  { value: "follow", label: "Follow for more", needsResource: false, hint: "Asks the viewer to follow. No resource to deliver, use when the piece itself is the value." },
  { value: "save", label: "Save this post", needsResource: false, hint: "Asks the viewer to save it for later, usually on a reference / how-to piece they'll want to come back to." },
  { value: "share", label: "Share it", needsResource: false, hint: "Asks the viewer to send it to someone it applies to. Good for relatable or \"send this to...\" pieces." },
  { value: "general", label: "General / other", needsResource: false, hint: "Anything else: a soft pitch, a link in bio, a question to answer in the comments." },
];
export const kindInfo = (kind?: string) => CTA_KINDS.find((item) => item.value === kind) || CTA_KINDS[CTA_KINDS.length - 1];

export default function CtaPicker({ open, onClose, ctas, selectedId, onPick }: { open: boolean; onClose: () => void; ctas: CtaItem[]; selectedId: string; onPick: (item: CtaItem) => void }) {
  const [kind, setKind] = useState("");
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState(selectedId);
  useEffect(() => { if (open) setFocusId(selectedId || ""); }, [open, selectedId]);
  const visible = ctas.filter((item) => (!kind || item.kind === kind) && (!query || JSON.stringify(item).toLowerCase().includes(query.toLowerCase())));
  const focus = ctas.find((item) => item.id === focusId) || null;
  const info = kindInfo(focus?.kind);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <Portal>
        <Overlay className="dialog-overlay" />
        <Content className="picker-dialog fw-picker">
          <Close className="dialog-close" aria-label="Close">×</Close>
          <div className="section-head"><div><Title>Choose a CTA</Title><Description>Pick the type of ask first, then a template. Select one on the left to read how it works.</Description></div></div>
          <div className="fw-picker-body">
            <div className="fw-picker-left">
              <div className="picker-tabs">{["", ...CTA_KINDS.map((item) => item.value)].map((value) => <button key={value || "all"} className={kind === value ? "active" : ""} onClick={() => setKind(value)}>{value ? kindInfo(value).label : "All"}</button>)}</div>
              <input className="picker-search" placeholder="Search…" value={query} onChange={(event) => setQuery(event.target.value)} />
              <div className="picker-list">
                {visible.map((item) => <button key={item.id} className={`picker-card ${focusId === item.id ? "active" : ""}`} onClick={() => setFocusId(item.id)}><div className="picker-card-copy"><strong>{item.name}</strong><span>{kindInfo(item.kind).label}{item.keyword ? ` · ${item.keyword}` : ""}{selectedId === item.id ? " · current" : ""}</span></div></button>)}
                {!visible.length && <p className="muted picker-empty">No matching CTA.</p>}
              </div>
            </div>
            <div className="fw-picker-right">
              {!focus ? <div className="fw-detail"><h3>Pick a type on the left</h3><p className="muted">Each CTA type is a different ask: comment a keyword, follow, save, share, or something else. The right panel explains each one and shows its wording once you select a template.</p></div> : (
                <div className="fw-detail">
                  <p className="eyebrow">{info.label.toUpperCase()}</p>
                  <h3>{focus.name}</h3>
                  <p className="muted">{info.hint}</p>
                  {focus.keyword && <p><strong>Keyword:</strong> {focus.keyword}</p>}
                  {focus.promise && <p><strong>Promise:</strong> {focus.promise}</p>}
                  {focus.text && <><h4>Wording</h4><p>{focus.text}</p></>}
                  {focus.resource && <p className="muted">Resource: {focus.resource.name}</p>}
                  {info.needsResource && !focus.resource && <p className="muted" style={{ color: "var(--warn, var(--ui-color-d9a23c))" }}>This type needs a resource to deliver. Add one after picking it.</p>}
                </div>
              )}
              <div className="fw-picker-actions"><button className="button primary" type="button" disabled={!focus} onClick={() => { if (focus) { onPick(focus); onClose(); } }}>Use this CTA</button></div>
            </div>
          </div>
        </Content>
      </Portal>
    </Dialog>
  );
}

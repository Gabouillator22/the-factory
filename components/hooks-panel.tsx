"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Root as Dialog,
  Portal as DialogPortal,
  Overlay as DialogOverlay,
  Close as DialogClose,
  Content as DialogContent,
  Description as DialogDescription,
  Title as DialogTitle,
} from "@radix-ui/react-dialog";
import { GlassCard } from "./ui";
import AiCharging from "./ui/ai-charging";
import { Check } from "lucide-react";

type Pick = { id: string; text?: string; type?: string; usesCount?: number; isTemplate?: boolean };
type Option = { text: string; pattern?: string; score?: number };
type Candidate = { hookId: string; template?: string; text: string; pattern?: string; isTemplate?: boolean; note?: string; options?: Option[] };

// Self-contained hooks card: links/generates/edits the up-to-3 hook slots for a piece. No state is
// shared with the frame, CTA or script cards — each piece-page card owns and persists its own slice.
export default function HooksPanel({ pieceId, initialHookId, initialHookCandidates = [] }: { pieceId: string; initialHookId?: string | null; initialHookCandidates?: Candidate[] }) {
  const [hookIds, setHookIds] = useState<string[]>(initialHookId ? [initialHookId] : []);
  const [hookCandidates, setHookCandidates] = useState<Candidate[]>(initialHookCandidates);
  const [linkedHooks, setLinkedHooks] = useState<Pick[]>([]);
  const [linkedTemplates, setLinkedTemplates] = useState<Pick[]>([]);
  const [hooksBusy, setHooksBusy] = useState(false);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [slotDraft, setSlotDraft] = useState("");
  const [picker, setPicker] = useState(false);
  const [detail, setDetail] = useState<Pick | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [items, setItems] = useState<Pick[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [manualText, setManualText] = useState("");
  const requestId = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [types, setTypes] = useState<string[]>([]);

  useEffect(() => {
    fetch(`/api/pieces/${pieceId}/hooks`).then((r) => (r.ok ? r.json() : [])).then((rows: Pick[]) => {
      setLinkedHooks(rows);
      setLinkedTemplates(rows.filter((item) => item.isTemplate));
      setHookIds((current) => {
        const generatedIds = hookCandidates.filter((c) => !c.isTemplate).map((c) => c.hookId);
        // `hookId` is only the legacy primary slot. When this piece has no generated
        // choices yet, hydrate every saved linked hook row so selected templates in
        // slots 2/3 aren't silently hidden behind that single legacy ID.
        const savedLinkedIds = rows.map((item) => item.id);
        return (generatedIds.length
          ? generatedIds
          : savedLinkedIds.length
            ? savedLinkedIds
            : current.length
              ? current
              : hookCandidates.map((candidate) => candidate.hookId)
        ).slice(0, 3);
      });
      setHookCandidates((current) => {
        // Keep linked inspiration records separate from the three generated delivery choices.
        if (current.some((candidate) => !candidate.isTemplate)) return current;
        const next = [...current];
        for (const item of rows) if (next.length < 3 && !next.some((c) => c.hookId === item.id)) next.push({ hookId: item.id, template: item.text || "", text: item.text || "", pattern: item.type || "", isTemplate: item.isTemplate });
        return next;
      });
    }).catch(() => {});
    fetch("/api/script-lab").then((r) => r.json()).then((d) => setTypes(d.types || [])).catch(() => {});
  }, [pieceId]);

  useEffect(() => () => { if (searchTimer.current) clearTimeout(searchTimer.current); abort.current?.abort(); }, []);

  async function load(nextPage = 1, filters: { query: string; type: string } = { query, type }) {
    const id = ++requestId.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setLoading(true); setError("");
    const params = new URLSearchParams({ q: filters.query, page: String(nextPage) });
    if (filters.type) params.set("type", filters.type);
    try {
      const response = await fetch(`/api/hooks?${params.toString()}`, { signal: controller.signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The hook library could not be loaded");
      if (id !== requestId.current) return;
      const results: Pick[] = data.hooks || [];
      setItems((current) => nextPage === 1 ? results : [...current, ...results.filter((item) => !current.some((x) => x.id === item.id))]);
      setPage(nextPage); setHasMore(Boolean(data.hasMore));
    } catch (err) {
      if (controller.signal.aborted || id !== requestId.current) return;
      setError(err instanceof Error ? err.message : "The hook library could not be loaded");
    } finally { if (id === requestId.current) setLoading(false); }
  }

  function search(nextQuery: string, nextType = type) {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    abort.current?.abort(); requestId.current += 1;
    setItems([]); setHasMore(false); setLoading(true); setError("");
    searchTimer.current = setTimeout(() => void load(1, { query: nextQuery, type: nextType }), nextQuery ? 220 : 0);
  }

  function openPicker() {
    setPicker(true); setDetail(null); setQuery(""); setType(""); setManualMode(false); setManualText("");
    setItems([]); setPage(1); setHasMore(false); setError("");
    void load(1, { query: "", type: "" });
  }

  async function saveSlotText(hookId: string, text: string) {
    try {
      const response = await fetch(`/api/pieces/${pieceId}/hooks/candidate`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ hookId, text }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setHookCandidates(data.candidates);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save hook"); }
  }

  async function linkHook(item: Pick) {
    const alreadyLinked = linkedHooks.some((hook) => hook.id === item.id);
    if (alreadyLinked) return toast.error("This hook is already linked to this content");
    const hasGenerated = hookCandidates.some((c) => !c.isTemplate);
    if (hasGenerated) {
      const linkResponse = await fetch(`/api/pieces/${pieceId}/hooks`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hookId: item.id }) });
      if (!linkResponse.ok) { const body = await linkResponse.json().catch(() => ({})); return toast.error(body.error || "Could not link template"); }
      setLinkedHooks((current) => current.some((hook) => hook.id === item.id) ? current : [...current, item]);
      if (item.isTemplate) setLinkedTemplates((current) => current.some((t) => t.id === item.id) ? current : [...current, item]);
      setPicker(false);
      return toast.success("Hook linked as inspiration. Regenerate hooks to use it.");
    }
    if (hookIds.length >= 3) return toast.error("A piece can have up to three hook options");
    const response = await fetch(`/api/pieces/${pieceId}/hooks`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hookId: item.id }) });
    if (!response.ok) { const body = await response.json().catch(() => ({})); return toast.error(body.error || `Could not link hook (${response.status})`); }
    setHookIds([...hookIds, item.id]);
    setLinkedHooks([...linkedHooks, item]);
    if (item.isTemplate) setLinkedTemplates((current) => current.some((t) => t.id === item.id) ? current : [...current, item]);
    setHookCandidates((current) => current.some((c) => c.hookId === item.id) || current.length >= 3 ? current : [...current, { hookId: item.id, template: item.text || "", text: item.text || "", pattern: item.type || "", isTemplate: item.isTemplate }]);
    setDetail(null); setPicker(false);
    toast.success("Hook linked");
  }

  async function unlinkHook(id: string) {
    const response = await fetch(`/api/pieces/${pieceId}/hooks/${id}`, { method: "DELETE" });
    if (!response.ok) { const body = await response.json().catch(() => ({})); return toast.error(body.error || `Could not unlink hook (${response.status})`); }
    setHookIds(hookIds.filter((x) => x !== id));
    setLinkedHooks(linkedHooks.filter((x) => x.id !== id));
    setLinkedTemplates(linkedTemplates.filter((x) => x.id !== id));
    setHookCandidates((current) => current.filter((c) => c.hookId !== id));
    toast.success("Hook unlinked");
  }

  async function createManualHook() {
    if (!manualText.trim()) return toast.error("Write a hook first");
    const response = await fetch("/api/hooks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: manualText.trim(), type: "Manual", source: "manual", sourceRef: pieceId, tags: ["manual"] }) });
    const item = await response.json();
    if (!response.ok) return toast.error(item.error || "Could not create hook");
    await linkHook(item);
  }

  async function generateHooks() {
    setHooksBusy(true);
    try {
      const response = await fetch("/api/agents/generate-hooks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pieceId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Generation failed");
      setHookCandidates(result.candidates || []);
      setHookIds((result.candidates || []).map((c: any) => c.hookId).slice(0, 3));
      toast.success("Hooks generated. Click one to rewrite it.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not generate hooks"); }
    finally { setHooksBusy(false); }
  }

  const visible = items.filter((item) => (!type || item.type === type) && (!query || JSON.stringify(item).toLowerCase().includes(query.toLowerCase())));
  const inspiration = linkedHooks.filter((hook) => !hookCandidates.some((c) => c.hookId === hook.id));

  return (
    <GlassCard className="script-studio hooks-card">
      <div className="section-head">
        <div>
          <p className="eyebrow">HOOKS</p>
          <h2>Make people stop</h2>
          <p className="muted">Generate hooks from the topic and frame, or link a template. Then rewrite them by hand.</p>
        </div>
        <span style={{ display: "flex", gap: 8 }}>
          <button className="button" type="button" onClick={openPicker}>Link a template</button>
          <button className="button primary" type="button" disabled={hooksBusy} onClick={() => void generateHooks()}>{hooksBusy ? "Generating…" : hookCandidates.some((c) => !c.isTemplate) ? "Regenerate hooks" : "Generate hooks"}</button>
        </span>
      </div>
      <div className="hook-picker">
        <label>Hooks · the body works after any one of these</label>
        <div style={{ display: "grid", gap: 10, marginTop: 6 }}>
          {[0, 1, 2].map((i) => {
            const hookId = hookIds[i];
            const linked = linkedHooks.find((h) => h.id === hookId);
            const candidate = hookCandidates.find((c) => c.hookId === hookId);
            const text = candidate?.text || "";
            const sourceTemplates = linkedHooks.filter((hook) => !hookCandidates.some((option) => option.hookId === hook.id));
            const sourceTemplate = candidate?.template || (candidate?.isTemplate ? linked?.text : sourceTemplates[i]?.text || sourceTemplates[0]?.text);
            if (!hookId) return hooksBusy
              ? <AiCharging key={i} active label={`Generating hook ${i + 1}`} className="hook-slot-charge"><div className="hook-slot-loading" /></AiCharging>
              : <button key={i} className="picker-trigger" style={{ borderStyle: "dashed", opacity: 0.7 }} onClick={openPicker}>+ Hook {i + 1}: link a hook template</button>;
            return (
              <div key={hookId} style={{ padding: 10, background: "rgba(255,255,255,.04)", borderRadius: 8 }}>
                {sourceTemplate && !candidate?.isTemplate && <div className="generated-hook-template"><span>Original template</span><p>{sourceTemplate}</p></div>}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <small className="muted">Hook {i + 1} · {candidate?.isTemplate ? (linked?.type || candidate.pattern || "Template") : (candidate?.pattern || "Generated option")}</small>
                  <button className="icon-button" onClick={() => unlinkHook(hookId)} aria-label="Unlink hook">×</button>
                </div>
                {(candidate?.options?.length || 0) > 1 && (
                  <div className="hook-option-picks" role="group" aria-label={`Pick a draft for hook ${i + 1}`}>
                    <small className="muted">AI drafted 3 — pick the one that sounds like you, then rewrite it if you want</small>
                    {candidate!.options!.map((option, optionIndex) => (
                      <div key={optionIndex} className={`hook-option-row ${option.text === text ? "picked" : ""}`}>
                        <button
                          className="hook-option-check"
                          type="button"
                          aria-label={option.text === text ? "Picked" : "Pick this draft"}
                          onClick={() => { if (option.text !== text) void saveSlotText(hookId, option.text); }}
                        >
                          {option.text === text ? <Check size={14} /> : <span className="hook-option-dot" />}
                        </button>
                        <p className="hook-option-text">{option.text}</p>
                      </div>
                    ))}
                  </div>
                )}
                <AiCharging active={hooksBusy} label={`Generating hook ${i + 1}`} className="hook-slot-charge">
                  {editingSlot === i ? (
                    <textarea className="hook-slot-editor" autoFocus value={slotDraft} onChange={(event) => setSlotDraft(event.target.value)} onBlur={() => { setEditingSlot(null); if (slotDraft.trim() && slotDraft !== text) saveSlotText(hookId, slotDraft.trim()); }} />
                  ) : (
                    <button className="inline-edit" style={{ width: "100%", textAlign: "left" }} onClick={() => { setEditingSlot(i); setSlotDraft(text || linked?.text || ""); }}>{text || (linked?.text ? `${linked.text} · not filled yet` : "Not filled yet")}</button>
                  )}
                </AiCharging>
              </div>
            );
          })}
        </div>
      </div>
      {inspiration.length > 0 && (
        <section className="hook-template-inspiration" aria-label="Linked hook templates">
          <div className="hook-template-heading"><div><h3>Linked hook inspiration</h3><p>Original templates stay unchanged. Use them as inspiration while you shape the generated hooks above.</p></div><span>{inspiration.length} linked</span></div>
          <div className="hook-template-list">{inspiration.map((template) => <article className="hook-template-row" key={template.id}><span className="hook-template-type">{template.type || "Hook template"}</span><p>{template.text || "Template text unavailable"}</p></article>)}</div>
        </section>
      )}
      <Dialog open={picker} onOpenChange={(open) => !open && setPicker(false)}>
        <DialogPortal>
          <DialogOverlay className="dialog-overlay" />
          <DialogContent className="picker-dialog">
            <DialogClose className="dialog-close" aria-label="Close">×</DialogClose>
            <div className="section-head"><div><DialogTitle>Choose hooks</DialogTitle><DialogDescription>Browse reusable hook templates, then open one to inspect it.</DialogDescription></div></div>
            <div className="picker-tabs">{["", ...types].map((category) => <button key={category || "all"} className={type === category ? "active" : ""} onClick={() => { setType(category); search(query, category); }}>{category || "All"}</button>)}</div>
            <input className="picker-search" placeholder="Search…" value={query} onChange={(event) => { setQuery(event.target.value); search(event.target.value, type); }} />
            <div className="manual-asset-box">
              <button className="button" type="button" onClick={() => setManualMode(!manualMode)}>{manualMode ? "Back to library" : "+ Add manual hook"}</button>
              {manualMode && <div className="manual-asset-form"><textarea value={manualText} onChange={(event) => setManualText(event.target.value)} placeholder="Write the hook for this content…" autoFocus /><button className="button primary" type="button" onClick={createManualHook}>Create and link hook</button></div>}
            </div>
            <div className="picker-list">
              {visible.map((item) => (
                <div className="picker-card" key={item.id} role="button" tabIndex={0} onClick={() => setDetail(item)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setDetail(item); }}>
                  <div className="picker-card-copy"><strong>{item.text}</strong><span>{item.type || "Reusable asset"} · {item.usesCount ?? 0} uses</span></div>
                  <button className="button button-sm picker-open-template" type="button" onClick={(event) => { event.stopPropagation(); setDetail(item); }}>Open</button>
                </div>
              ))}
              {loading && <p className="muted picker-empty" role="status">Loading hooks…</p>}
              {error && <div className="picker-load-error" role="alert"><span>{error}</span><button className="button button-sm" type="button" disabled={loading} onClick={() => void load(page, { query, type })}>Retry</button></div>}
              {!loading && !error && !visible.length && <p className="muted picker-empty">No matching hook assets.</p>}
              {hasMore && <button className="button picker-load-more" type="button" disabled={loading} onClick={() => void load(page + 1, { query, type })}>{loading ? "Loading…" : "Load more hooks"}</button>}
            </div>
          </DialogContent>
        </DialogPortal>
      </Dialog>
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogPortal>
          <DialogOverlay className="dialog-overlay dialog-overlay-top" />
          <DialogContent className="picker-detail-dialog">
            <DialogClose className="dialog-close" aria-label="Close">×</DialogClose>
            <div className="section-head"><div><DialogTitle>{detail?.text}</DialogTitle><DialogDescription>{detail?.type || "Reusable asset"}</DialogDescription></div></div>
            <div className="picker-detail-copy">{detail?.text}</div>
            <button className="button primary" onClick={() => detail && linkHook(detail)}>＋ Link to this content</button>
          </DialogContent>
        </DialogPortal>
      </Dialog>
    </GlassCard>
  );
}

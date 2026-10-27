"use client";
import { useEffect, useState } from "react";
import useSWR from "swr";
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

const fetcher = (url: string) => fetch(url).then((r) => r.json());
type Pick = {
  id: string;
  name?: string;
  text?: string;
  type?: string;
  kind?: string;
  keyword?: string;
  resource?: { id: string; name: string; description?: string } | null;
  template?: string;
  beats?: string;
  category?: string;
  usesCount?: number;
};
type PickerKind = "hook" | "framework" | "cta";
export default function ScriptStudio({
  pieceId,
  platform,
  format,
  initialHook,
  initialScript,
  initialHookId,
  initialCtaId,
  initialStructureId,
  initialScriptId,
  initialFlags = [],
  initialHookCandidates = [],
  initialActiveHook = null,
}: {
  pieceId: string;
  platform: string;
  format: string;
  initialHook: string | null;
  initialScript: string | null;
  initialHookId?: string | null;
  initialCtaId?: string | null;
  initialStructureId?: string | null;
  initialScriptId?: string | null;
  initialFlags?: string[];
  initialHookCandidates?: Array<{ template_hook_id: string; template: string; filled: Array<{ hook: string; pattern: string }>; fits?: boolean; note?: string }>;
  initialActiveHook?: string | null;
}) {
  const { data: lab } = useSWR("/api/script-lab", fetcher);
  const { data: aiSettings } = useSWR("/api/settings/ai", fetcher);
  const { data: writerSettings } = useSWR("/api/agents/writers", fetcher);
  const [hookIds, setHookIds] = useState<string[]>(
    initialHookId ? [initialHookId] : [],
  );
  const [hookCandidates, setHookCandidates] = useState(initialHookCandidates);
  const [activeHook, setActiveHook] = useState<string | null>(initialActiveHook);
  const [fillingHooks, setFillingHooks] = useState(false);
  async function fillHookTemplates() { setFillingHooks(true); try { const response = await fetch(`/api/pieces/${pieceId}/hooks/fill`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hookIds }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Hook fill failed'); setHookCandidates(data.candidates); setActiveHook(data.activeHook); toast.success('Hook variants generated'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Hook fill failed'); } finally { setFillingHooks(false); } }
  async function setActive(hook: string) { setActiveHook(hook); try { await fetch(`/api/pieces/${pieceId}/hooks/set-active`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hookText: hook }) }); toast.success('Active hook updated'); } catch { toast.error('Could not save active hook'); } }
  const [linkedHooks, setLinkedHooks] = useState<Pick[]>([]);
  const [structureId, setStructureId] = useState(initialStructureId || "");
  const [ctaId, setCtaId] = useState(initialCtaId || "");
  const [resourceId, setResourceId] = useState("");
  const [script, setScript] = useState(initialScript || "");
  const [scriptId, setScriptId] = useState(initialScriptId || "");
  const [flags, setFlags] = useState(initialFlags);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState("");
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const defaultAgent = format === "youtube_long" || platform === "youtube" ? "youtube-long-form-writer" : format.startsWith("carousel") ? "instagram-carousel-writer" : format === "x_thread" ? "x-thread-writer" : format === "tweet" || platform === "x" ? "x-post-writer" : format === "linkedin_post" || platform === "linkedin" ? "linkedin-post-writer" : platform === "tiktok" ? "tiktok-short-writer" : "instagram-reel-writer";
  const [agentName, setAgentName] = useState(defaultAgent);
  const [modelId, setModelId] = useState("openai_gpt4o");
  const [detail, setDetail] = useState<Pick | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [hookPage, setHookPage] = useState(1);
  const [moreHooks, setMoreHooks] = useState<Pick[]>([]);
  const [manualMode, setManualMode] = useState(false);
  const [manualText, setManualText] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualKeyword, setManualKeyword] = useState("");
  useEffect(() => {
    fetch(`/api/pieces/${pieceId}/hooks`)
      .then((r) => (r.ok ? r.json() : []))
      .then((items: Pick[]) => {
        setLinkedHooks(items);
        setHookIds(items.map((x) => x.id));
      })
      .catch(() => {});
  }, [pieceId]);
  useEffect(() => {
    if (!script.trim() && !scriptId) return;
    const timer = setTimeout(async () => {
      setSaveState("Saving…");
      try {
        const response = scriptId
          ? await fetch(`/api/scripts/${scriptId}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ body: script }),
            })
          : await fetch(`/api/pieces/${pieceId}/script`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                body: script,
                structureId: structureId || null,
              }),
            });
        if (!response.ok) throw new Error();
        const saved = await response.json();
        if (!scriptId) setScriptId(saved.id);
        setSaveState("Saved");
      } catch {
        setSaveState("Save failed");
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [script, scriptId, pieceId, structureId]);
  const hooks: Pick[] = lab?.hooks || [],
    structures: Pick[] = lab?.structures || [],
    ctas: Pick[] = lab?.ctas || [],
    resources: Pick[] = lab?.resources || [];
  const allHooks = [...linkedHooks, ...hooks, ...moreHooks].filter(
    (item, index, array) => array.findIndex((x) => x.id === item.id) === index,
  );
  const activeCta = ctas.find((x) => x.id === ctaId);
  const resourceNeeded =
    activeCta?.kind === "value_asset" || activeCta?.kind === "comment_keyword";
  async function loadHooks(nextPage = 1) {
    const response = await fetch(
      `/api/script-lab?q=${encodeURIComponent(query)}&page=${nextPage}${type ? `&type=${encodeURIComponent(type)}` : ""}`,
    );
    const data = await response.json();
    setMoreHooks(
      nextPage === 1 ? data.hooks || [] : [...moreHooks, ...(data.hooks || [])],
    );
    setHookPage(nextPage);
  }
  function openPicker(kind: PickerKind) {
    setPicker(kind);
    setDetail(null);
    setQuery("");
    setType("");
    setManualMode(false);
    setManualText("");
    setManualName("");
    setManualKeyword("");
    if (kind === "hook") loadHooks(1);
  }
  async function linkHook(item: Pick) {
    if (hookIds.length >= 3 || hookIds.includes(item.id))
      return toast.error("A piece can have up to three hooks");
    const response = await fetch(`/api/pieces/${pieceId}/hooks`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hookId: item.id }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      return toast.error(body.error || `Could not link hook (${response.status})`);
    }
    setHookIds([...hookIds, item.id]);
    setLinkedHooks([...linkedHooks, item]);
    setDetail(null);
    setPicker(null);
    toast.success("Hook linked");
  }
  async function unlinkHook(id: string) {
    const response = await fetch(`/api/pieces/${pieceId}/hooks/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      return toast.error(body.error || `Could not unlink hook (${response.status})`);
    }
    setHookIds(hookIds.filter((x) => x !== id));
    setLinkedHooks(linkedHooks.filter((x) => x.id !== id));
    toast.success("Hook unlinked");
  }
  async function linkRecord(kind: PickerKind, item: Pick) {
    if (kind === "hook") return linkHook(item);
    if (kind === "framework") {
      const response = await fetch(`/api/pieces/${pieceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ structureId: item.id }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        return toast.error(body.error || `Could not link framework (${response.status})`);
      }
      setStructureId(item.id);
      toast.success("Framework linked");
    }
    if (kind === "cta") {
      const response = await fetch(`/api/pieces/${pieceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ctaId: item.id }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        return toast.error(body.error || `Could not link CTA (${response.status})`);
      }
      setCtaId(item.id);
      setResourceId(item.resource?.id || "");
      toast.success("CTA linked");
    }
    setDetail(null);
    setPicker(null);
  }
  async function createManualAsset() {
    if (picker === "hook") {
      if (!manualText.trim()) return toast.error("Write a hook first");
      const response = await fetch("/api/hooks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: manualText.trim(), type: "Manual", source: "manual", sourceRef: pieceId, tags: ["manual"] }) });
      const item = await response.json();
      if (!response.ok) return toast.error(item.error || "Could not create hook");
      await linkHook(item);
      return;
    }
    if (!manualName.trim() && !manualText.trim()) return toast.error("Write a CTA first");
    const response = await fetch("/api/ctas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: manualName.trim() || manualText.trim(), text: manualText.trim() || manualName.trim(), keyword: manualKeyword.trim() }) });
    const item = await response.json();
    if (!response.ok) return toast.error(item.error || "Could not create CTA");
    await linkRecord("cta", item);
  }
  async function generate() {
    if (!hookIds.length)
      return toast.error("Link a hook before generating the script");
    setBusy(true);
    try {
      const linked = await fetch(`/api/pieces/${pieceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          hookId: hookIds[0],
          ctaId: ctaId || null,
          structureId: structureId || null,
        }),
      });
      if (!linked.ok) throw new Error("Could not save linked records");
      const response = await fetch("/api/agents/generate-script", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pieceId,
          hookIds,
          ctaId: ctaId || undefined,
          structureLibId: structureId || undefined,
          agentName,
          modelId: modelId || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Generation failed");
      setScript(result.script.body || "");
      setScriptId(result.script.id);
      setFlags(result.script.flags || []);
      toast.success("Script generated — review before production");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }
  const pickerItems =
    picker === "hook" ? moreHooks : picker === "framework" ? structures : ctas;
  const categories =
    picker === "hook"
      ? ["", ...(lab?.types || [])]
      : picker === "framework"
        ? ["", "Storytelling", "Educational"]
        : [
            "",
            "value_asset",
            "comment_keyword",
            "dm",
            "newsletter",
            "booking",
            "follow",
            "save",
          ];
  const visibleItems = pickerItems.filter((item: any) => {
    if (type && picker === "framework" && item.category !== type) return false;
    if (type && picker === "cta" && item.kind !== type) return false;
    if (type && picker === "hook" && item.type !== type) return false;
    if (!query) return true;
    return JSON.stringify(item).toLowerCase().includes(query.toLowerCase());
  });
  return (
    <div id="script-workspace">
      <GlassCard className="script-studio">
        <div className="section-head">
          <div>
            <p className="eyebrow">SCRIPT WORKSPACE</p>
            <h2>Build the content</h2>
            <p className="muted">
              Link reusable assets, generate, then edit directly.
            </p>
          </div>
          <span className="save-state">{saveState}</span>
        </div>
        <div className="script-readiness">
          <span className={hookIds.length ? "ready" : ""}>
            {hookIds.length ? "✓" : "1"} Hook
          </span>
          <span className={structureId ? "ready" : ""}>
            {structureId ? "✓" : "2"} Framework
          </span>
          <span className={ctaId ? "ready" : ""}>{ctaId ? "✓" : "3"} CTA</span>
          <small>
            A hook is required. Framework and CTA improve the output but remain
            optional.
          </small>
        </div>
        <div className="script-slots">
          <div className="hook-picker">
            <label>Hooks · {hookIds.length}/3</label>
            <button
              className="picker-trigger"
              onClick={() => openPicker("hook")}
            >
              {hookIds.length
                ? `${hookIds.length} hook${hookIds.length > 1 ? "s" : ""} linked`
                : initialHook || "Choose hooks"}
            </button>
            <div className="linked-hooks">
              {linkedHooks.map((item) => (
                <div className="linked-hook" key={item.id}>
                  <span>{item.text || item.id}</span>
                  <button
                    className="icon-button"
                    onClick={() => unlinkHook(item.id)}
                    aria-label="Unlink hook"
                  >
                    ×
                  </button>
                  <button
                    className="button button-sm"
                    onClick={() => {
                      setPicker("hook");
                      setDetail(item);
                    }}
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
            {hookIds.length > 0 && <div style={{ marginTop: 10 }}>
              <button className="button button-sm" disabled={fillingHooks} onClick={fillHookTemplates}>{fillingHooks ? 'Filling…' : hookCandidates.length ? 'Re-fill hooks for this topic' : 'Fill hooks for this topic'}</button>
              {hookCandidates.length > 0 && <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
                {hookCandidates.map((c, i) => <div key={i} style={{ padding: 10, background: 'rgba(255,255,255,.04)', borderRadius: 8 }}>
                  <small className="muted" style={{ display: 'block', marginBottom: 6 }}>Template · {c.template.slice(0, 90)}</small>
                  {(c.filled || []).map((f, j) => <div key={j} style={{ padding: 8, background: activeHook === f.hook ? 'rgba(100,220,160,.14)' : 'rgba(255,255,255,.03)', borderRadius: 6, marginBottom: 6, cursor: 'pointer', border: activeHook === f.hook ? '1px solid rgba(100,220,160,.5)' : '1px solid transparent' }} onClick={() => setActive(f.hook)}>
                    <small className="muted">{f.pattern} {activeHook === f.hook ? '· active' : '· click to use'}</small>
                    <p style={{ margin: '4px 0 0', fontSize: 14 }}>{f.hook}</p>
                  </div>)}
                </div>)}
              </div>}
            </div>}
          </div>
          <label>
            Framework
            <button
              className="picker-trigger"
              onClick={() => openPicker("framework")}
            >
              {structures.find((x) => x.id === structureId)?.name ||
                "Choose a framework"}
            </button>
          </label>
          <label>
            CTA
            <button
              className="picker-trigger"
              onClick={() => openPicker("cta")}
            >
              {activeCta?.name || "Choose a CTA"}
            </button>
          </label>
        </div>
        {resourceNeeded && (
          <label className="resource-select">
            Value asset
            <select
              value={resourceId}
              onChange={async (e) => {
                const value = e.target.value;
                setResourceId(value);
                if (ctaId)
                  await fetch(`/api/ctas/${ctaId}`, {
                    method: "PATCH",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ resourceId: value || null }),
                  });
              }}
            >
              <option value="">Choose a resource</option>
              {resources.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="script-toolbar">
          <div className="script-generation-settings">
            <label>
              Writing agent
              <select value={agentName} onChange={(event) => setAgentName(event.target.value)}>
                {(writerSettings?.agents || [{ name: defaultAgent, role: defaultAgent }]).map((agent: any) => <option value={agent.name} key={agent.name}>{agent.role || agent.name}</option>)}
              </select>
            </label>
            <label>
              OpenAI model
              <select value={modelId} onChange={(event) => setModelId(event.target.value)}>
                {(aiSettings?.providers?.find((provider: any) => provider.id === "openai")?.models || []).map((model: any) => <option value={model.id} key={model.id}>{model.displayName}</option>)}
              </select>
            </label>
            <a className="text-link agent-settings-link" href="/agents/settings">Agent settings ↗</a>
            <a className="text-link agent-settings-link" href={`/agents/writers/${agentName}`}>Edit this agent ↗</a>
            <a className="text-link agent-settings-link" href="/settings/ai">Models & providers ↗</a>
          </div>
          <button
            className="button primary"
            onClick={generate}
            disabled={busy || !hookIds.length}
          >
            {busy
              ? "Generating…"
              : script
                ? "Regenerate script"
                : "Generate with AI"}
          </button>
        </div>
        {flags.length > 0 && (
          <details className="script-flags">
            <summary>⚠ {flags.length} items to review</summary>
            <ul>
              {flags.map((flag, i) => (
                <li key={`${flag}-${i}`}>{flag.replaceAll("_", " ")}</li>
              ))}
            </ul>
          </details>
        )}
        <textarea
          className="script-editor"
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder="Generated script appears here. You can edit it freely; changes auto-save."
        />
        <div className="script-footer">
          <span>
            {script.trim() ? script.trim().split(/\s+/).length : 0} words
          </span>
          <span>
            {scriptId
              ? `Version saved · ${saveState || "Ready"}`
              : "Generate to create the first version"}
          </span>
        </div>
        <Dialog
          open={!!picker}
          onOpenChange={(open) => !open && setPicker(null)}
        >
          <DialogPortal>
            <DialogOverlay className="dialog-overlay" />
            <DialogContent className="picker-dialog">
              <DialogClose className="dialog-close" aria-label="Close">
                ×
              </DialogClose>
              <div className="section-head">
                <div>
                  <DialogTitle>
                    Choose{" "}
                    {picker === "hook"
                      ? "hooks"
                      : picker === "framework"
                        ? "a framework"
                        : "a CTA"}
                  </DialogTitle>
                  <DialogDescription>
                    Browse reusable assets, then open an item to inspect the
                    full record.
                  </DialogDescription>
                </div>
              </div>
              <div className="picker-tabs">
                {categories.map((category) => (
                  <button
                    className={type === category ? "active" : ""}
                    key={category || "all"}
                    onClick={() => {
                      setType(category);
                      if (picker === "hook") loadHooks(1);
                    }}
                  >
                    {category || "All"}
                  </button>
                ))}
              </div>
              <input
                className="picker-search"
                placeholder="Search…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (picker === "hook") setTimeout(() => loadHooks(1), 250);
                }}
              />
              {(picker === "hook" || picker === "cta") && <div className="manual-asset-box"><button className="button" type="button" onClick={() => setManualMode(!manualMode)}>{manualMode ? "Back to library" : picker === "hook" ? "+ Add manual hook" : "+ Add manual CTA"}</button>{manualMode && <div className="manual-asset-form">{picker === "hook" ? <textarea value={manualText} onChange={(event) => setManualText(event.target.value)} placeholder="Write the hook for this content…" autoFocus /> : <><input value={manualName} onChange={(event) => setManualName(event.target.value)} placeholder="CTA name" autoFocus /><input value={manualKeyword} onChange={(event) => setManualKeyword(event.target.value)} placeholder="Keyword (optional)" /><textarea value={manualText} onChange={(event) => setManualText(event.target.value)} placeholder="CTA text / promise…" /></>}<button className="button primary" type="button" onClick={createManualAsset}>{picker === "hook" ? "Create and link hook" : "Create and link CTA"}</button></div>}</div>}
              <div className="picker-list">
                {visibleItems.map((item: any) => (
                  <div
                    className="picker-card"
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetail(item)}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setDetail(item); }}
                  >
                    <div className="picker-card-copy">
                      <strong>{item.text || item.name}</strong>
                      <span>
                        {item.type || item.category || item.kind || "Reusable asset"} · {item.usesCount ?? 0} uses
                      </span>
                    </div>
                    <button className="button button-sm picker-open-template" type="button" onClick={(event) => { event.stopPropagation(); setDetail(item); }}>
                      {picker === "framework" ? "Open template" : "Open"}
                    </button>
                  </div>
                ))}
                {!visibleItems.length && <p className="muted picker-empty">No matching {picker} assets.</p>}
                {picker === "hook" && (
                  <button
                    className="button"
                    onClick={() => loadHooks(hookPage + 1)}
                  >
                    Load more
                  </button>
                )}
              </div>
            </DialogContent>
          </DialogPortal>
        </Dialog>
        <Dialog
          open={!!detail}
          onOpenChange={(open) => !open && setDetail(null)}
        >
          <DialogPortal>
            <DialogOverlay className="dialog-overlay dialog-overlay-top" />
            <DialogContent className="picker-detail-dialog">
              <DialogClose className="dialog-close" aria-label="Close">
                ×
              </DialogClose>
              <div className="section-head">
                <div>
                  <DialogTitle>{detail?.text || detail?.name}</DialogTitle>
                  <DialogDescription>
                    {detail?.type ||
                      detail?.category ||
                      detail?.kind ||
                      "Reusable asset"}
                  </DialogDescription>
                </div>
              </div>
              <div className="picker-detail-copy">
                {detail?.template ||
                  detail?.beats ||
                  detail?.resource?.description ||
                  detail?.text ||
                  detail?.name}
              </div>
              <button
                className="button primary"
                onClick={() => detail && linkRecord(picker || "hook", detail)}
              >
                ＋ Link to this content
              </button>
            </DialogContent>
          </DialogPortal>
        </Dialog>
      </GlassCard>
    </div>
  );
}

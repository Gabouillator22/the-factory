"use client";
import { useFormats } from '../lib/use-formats';
import { Select } from './ui/select'; import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Copy, RefreshCw } from "lucide-react";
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
  isTemplate?: boolean;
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
  initialFrameText = "",
  initialFrame = null,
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
  initialHookCandidates?: Array<{ hookId: string; template?: string; text: string; pattern?: string; isTemplate?: boolean; note?: string }>;
  initialActiveHook?: string | null;
  initialFrameText?: string;
  initialFrame?: any;
}) {
  const { data: lab } = useSWR("/api/script-lab", fetcher);
  const { data: writerSettings } = useSWR("/api/agents/writers", fetcher);
  const [hookIds, setHookIds] = useState<string[]>(
    initialHookId ? [initialHookId] : [],
  );
  const [hookCandidates, setHookCandidates] = useState(initialHookCandidates);
  const [previewSlot, setPreviewSlot] = useState(0);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [slotDraft, setSlotDraft] = useState('');
  async function saveSlotText(hookId: string, text: string) {
    try {
      const response = await fetch(`/api/pieces/${pieceId}/hooks/candidate`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hookId, text }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setHookCandidates(data.candidates);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save hook'); }
  }
  const [linkedHooks, setLinkedHooks] = useState<Pick[]>([]);
  const [linkedTemplates, setLinkedTemplates] = useState<Pick[]>([]);
  const [structureId, setStructureId] = useState(initialStructureId || "");
  const [ctaId, setCtaId] = useState(initialCtaId || "");
  const [resourceId, setResourceId] = useState("");
  const [script, setScript] = useState(initialScript || "");
  const [scriptId, setScriptId] = useState(initialScriptId || "");
  const [flags, setFlags] = useState(initialFlags);
  const [frameText, setFrameText] = useState(initialFrameText || "");
  const [frame, setFrame] = useState<any>(initialFrame);
  const [frameDirty, setFrameDirty] = useState(false);
  const [frameBusy, setFrameBusy] = useState(false);
  const [frameSaveState, setFrameSaveState] = useState("");
  const [mobilePanel, setMobilePanel] = useState<"script" | "frame">("script");
  const [busy, setBusy] = useState(false);
  const [dmBusy, setDmBusy] = useState(false);
  const [saveState, setSaveState] = useState("");
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const fm = useFormats();
  const legacyAgent = format === "youtube_long" || platform === "youtube" ? "youtube-long-form-writer" : format.startsWith("carousel") ? "instagram-carousel-writer" : format === "x_thread" ? "x-thread-writer" : format === "tweet" || platform === "x" ? "x-post-writer" : format === "linkedin_post" || platform === "linkedin" ? "linkedin-post-writer" : platform === "tiktok" ? "tiktok-short-writer" : "instagram-reel-writer";
  const defaultAgent = fm.ready ? fm.agentFor(platform, format) : legacyAgent;
  const [agentName, setAgentName] = useState(defaultAgent);
  const [agentTouched, setAgentTouched] = useState(false);
  useEffect(() => { if (fm.ready && !agentTouched) setAgentName(defaultAgent); }, [fm.ready, defaultAgent, agentTouched]);
  const [modelId, setModelId] = useState("");
  // The provider actually bound to this agent, not a hardcoded guess — agents can be bound to
  // any configured provider (Anthropic, OpenAI, etc), and forcing openai_gpt4o here used to
  // silently override a non-OpenAI binding every time a script was generated.
  useEffect(() => {
    const current = writerSettings?.agents?.find((a: any) => a.name === agentName);
    if (current?.binding?.modelId) setModelId(current.binding.modelId);
  }, [agentName, writerSettings]);
  const [detail, setDetail] = useState<Pick | null>(null);
  async function createDmFlow() {
    setDmBusy(true);
    try {
      const response = await fetch("/api/automation/from-piece", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pieceId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create a DM flow");
      toast.success(data.reused ? "Existing DM flow opened for review" : "DM flow created as a draft. Review the post scope before activation.");
      window.location.href = `/automation/${data.automation.id}`;
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create a DM flow"); }
    finally { setDmBusy(false); }
  }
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
        setLinkedTemplates(items.filter((item) => item.isTemplate));
        setHookIds((current) => {
          const generatedIds = hookCandidates.filter((candidate) => !candidate.isTemplate).map((candidate) => candidate.hookId);
          return (generatedIds.length ? generatedIds : current.length ? current : items.map((item) => item.id)).slice(0, 3);
        });
        setHookCandidates((current) => {
          const next = [...current];
          for (const item of items) {
            if (!next.some((candidate) => candidate.hookId === item.id)) {
              next.push({ hookId: item.id, template: item.text || "", text: item.text || "", pattern: item.type || "", isTemplate: item.isTemplate });
            }
          }
          return next;
        });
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
  useEffect(() => {
    if (!frameDirty || !scriptId) return;
    const timer = setTimeout(async () => {
      setFrameSaveState("Saving…");
      try {
        const response = await fetch(`/api/scripts/${scriptId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ frameText }) });
        if (!response.ok) throw new Error();
        setFrameSaveState("Saved"); setFrameDirty(false);
      } catch { setFrameSaveState("Save failed"); }
    }, 800);
    return () => clearTimeout(timer);
  }, [frameText, frameDirty, scriptId]);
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
    if (item.isTemplate) setLinkedTemplates((current) => current.some((template) => template.id === item.id) ? current : [...current, item]);
    setHookCandidates((current) => current.some((candidate) => candidate.hookId === item.id)
      ? current
      : [...current, { hookId: item.id, template: item.text || "", text: item.text || "", pattern: item.type || "", isTemplate: item.isTemplate }]);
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
    setLinkedTemplates(linkedTemplates.filter((x) => x.id !== id));
    setHookCandidates((current) => current.filter((candidate) => candidate.hookId !== id));
    toast.success("Hook unlinked");
  }
  async function linkRecord(kind: PickerKind, item: Pick) {
    try {
      if (kind === "hook") return await linkHook(item);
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
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network request failed";
      toast.error(`Could not link ${kind}: ${reason}. Your selection is still open; try again.`);
    }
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
    const activeHookIds = hookIds;
    setBusy(true);
    try {
      if (!activeHookIds.length) throw new Error("Link a hook before generating the script");
      const response = await fetch("/api/agents/generate-script", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pieceId,
          hookIds: activeHookIds,
          ctaId: ctaId || undefined,
          structureLibId: structureId || undefined,
          agentName,
          modelId: modelId || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Generation failed");
      if (typeof result.script?.body === "string") setScript(result.script.body);
      if (result.script?.id) setScriptId(result.script.id);
      setFlags(result.script?.flags || []);
      if (typeof result.frameText === "string") { setFrameText(result.frameText); setFrameDirty(false); }
      if (result.frame) setFrame(result.frame);
      if (Array.isArray(result.hookOptions)) {
        setHookCandidates(
          result.hookOptions.map((h: any) => ({ hookId: h.hookId, template: h.text, text: h.text, pattern: "", isTemplate: h.isTemplate })),
        );
        setPreviewSlot(0);
      }
      if (result.scriptError && result.frameText) toast.error(`Talking frame saved; script generation failed: ${result.scriptError}`, { duration: 10000 });
      else if (result.frameError) toast.error(`Script saved, but talking-frame generation failed: ${result.frameError}. Use “Generate bullets from this script” to retry.`, { duration: 10000 });
      else toast.success("Script and talking frame generated — review both before production");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error";
      toast.error(`Script + talking-frame generation failed: ${detail}. Existing work was left unchanged.`, { duration: 10000 });
    } finally {
      setBusy(false);
    }
  }
  async function rebuildFrame() {
    if (!scriptId && !script.trim()) return toast.error("Generate a script before building its talking frame");
    setFrameBusy(true);
    try {
      const response = await fetch("/api/agents/generate-frame", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(scriptId ? { scriptId } : { pieceId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not build talking frame");
      setScriptId(result.script.id); setFrame(result.frame); setFrameText(result.frameText || ""); setFrameDirty(false);
      toast.success("Talking frame rebuilt from the current script");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not build talking frame"); }
    finally { setFrameBusy(false); }
  }
  async function copyFrame() {
    try { await navigator.clipboard.writeText(frameText); toast.success("Talking frame copied"); }
    catch { toast.error("Could not access clipboard"); }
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
            <label>Hooks · the body works after any one of these</label>
            <div style={{ display: "grid", gap: 10, marginTop: 6 }}>
              {[0, 1, 2].map((i) => {
                const hookId = hookIds[i];
                const linked = linkedHooks.find((h) => h.id === hookId);
                const candidate = hookCandidates.find((c) => c.hookId === hookId);
                const text = candidate?.text || "";
                if (!hookId)
                  return (
                    <button
                      key={i}
                      className="picker-trigger"
                      style={{ borderStyle: "dashed", opacity: 0.7 }}
                      onClick={() => openPicker("hook")}
                    >
                      + Hook {i + 1}: link a hook template
                    </button>
                  );
                return (
                  <div
                    key={hookId}
                    style={{ padding: 10, background: "rgba(255,255,255,.04)", borderRadius: 8 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 6,
                      }}
                    >
                      <small className="muted">
                        Hook {i + 1} · {candidate?.isTemplate ? (linked?.type || candidate.pattern || "Template") : (candidate?.pattern || "Generated option")}
                      </small>
                      <button
                        className="icon-button"
                        onClick={() => unlinkHook(hookId)}
                        aria-label="Unlink hook"
                      >
                        ×
                      </button>
                    </div>
                    {editingSlot === i ? (
                      <textarea
                        autoFocus
                        value={slotDraft}
                        onChange={(event) => setSlotDraft(event.target.value)}
                        onBlur={() => {
                          setEditingSlot(null);
                          if (slotDraft.trim() && slotDraft !== text) saveSlotText(hookId, slotDraft.trim());
                        }}
                      />
                    ) : (
                      <button
                        className="inline-edit"
                        style={{ width: "100%", textAlign: "left" }}
                        onClick={() => {
                          setEditingSlot(i);
                          setSlotDraft(text || linked?.text || "");
                        }}
                      >
                        {text ||
                          (linked?.text ? `${linked.text} · not filled yet` : "Not filled yet")}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {hookCandidates.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <label style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  Preview full script with:
                </label>
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  {hookIds.map((id, i) => (
                    <button
                      key={id}
                      className={previewSlot === i ? "chip active" : "chip"}
                      onClick={() => setPreviewSlot(i)}
                    >
                      Hook {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}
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
        {linkedTemplates.length > 0 && (
          <section className="hook-template-inspiration" aria-label="Linked hook templates">
            <div className="hook-template-heading">
              <div>
                <h3>Linked hook templates</h3>
                <p>Original templates stay unchanged. Use them as inspiration while you shape the generated hooks above.</p>
              </div>
              <span>{linkedTemplates.length} linked</span>
            </div>
            <div className="hook-template-list">
              {linkedTemplates.map((template) => (
                <article className="hook-template-row" key={template.id}>
                  <span className="hook-template-type">{template.type || "Hook template"}</span>
                  <p>{template.text || "Template text unavailable"}</p>
                </article>
              ))}
            </div>
          </section>
        )}
        {resourceNeeded && (
          <label className="resource-select">
            Value asset
            <Select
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
            </Select>
          </label>
        )}
        <div className="script-toolbar">
          <div className="script-generation-settings">
            <label>
              Writing agent
              <Select value={agentName} onChange={(event) => { setAgentTouched(true); setAgentName(event.target.value); }}>
                {(writerSettings?.agents || [{ name: defaultAgent, role: defaultAgent }]).map((agent: any) => <option value={agent.name} key={agent.name}>{agent.role || agent.name}</option>)}
              </Select>
            </label>
            <label>
              Model
              <Select value={modelId} onChange={(event) => setModelId(event.target.value)}>
                {(writerSettings?.models || []).map((model: any) => <option value={model.id} key={model.id}>{model.provider?.displayName || model.providerId} — {model.displayName}</option>)}
              </Select>
            </label>
            <a className="text-link agent-settings-link" href="/agents/settings">Agent settings ↗</a>
            <a className="text-link agent-settings-link" href={`/agents/writers/${agentName}`}>Edit this agent ↗</a>
            <a className="text-link agent-settings-link" href="/settings/ai">Models & providers ↗</a>
          </div>
          <button
            className="button primary"
            onClick={() => generate()}
            disabled={busy || (!hookIds.length && !script)}
          >
            {busy ? "Generating both…" : script ? "Regenerate script + talking frame" : "Generate script + talking frame"}
          </button>
          {ctaId && <button className="button" type="button" onClick={createDmFlow} disabled={dmBusy}><span aria-hidden="true">↗</span> {dmBusy ? "Preparing…" : "Activate DM"}</button>}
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
        {hookCandidates[previewSlot]?.text && (
          <div
            style={{
              padding: 10,
              marginBottom: 8,
              borderRadius: 8,
              background: "rgba(100,180,255,.06)",
              border: "1px solid rgba(100,180,255,.2)",
            }}
          >
            <small className="muted" style={{ display: "block", marginBottom: 6 }}>
              Read-to-camera preview with Hook {previewSlot + 1} (not editable here — edit the hook
              field or the body below)
            </small>
            <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14 }}>
              {hookCandidates[previewSlot].text}
            </p>
          </div>
        )}
        <div className="script-mobile-tabs" role="tablist" aria-label="Script outputs">
          <button role="tab" aria-selected={mobilePanel === "script"} className={mobilePanel === "script" ? "active" : ""} onClick={() => setMobilePanel("script")}>Script</button>
          <button role="tab" aria-selected={mobilePanel === "frame"} className={mobilePanel === "frame" ? "active" : ""} onClick={() => setMobilePanel("frame")}>Talking frame</button>
        </div>
        <div className="script-output-grid">
          <section className={`script-output-panel script-output-main ${mobilePanel === "script" ? "mobile-active" : ""}`} aria-label="Written script">
            <header><div><h3>Script</h3><small>{scriptId ? saveState || "Saved version" : "Ready to generate"}</small></div></header>
            <textarea className="script-editor" value={script} onChange={(e) => setScript(e.target.value)} placeholder="The full written script, ready to read to camera. Changes auto-save." />
            <div className="script-footer"><span>{(hookCandidates[previewSlot]?.text ? hookCandidates[previewSlot].text.trim().split(/\s+/).length : 0) + (script.trim() ? script.trim().split(/\s+/).length : 0)} words with Hook {previewSlot + 1}</span><span>{saveState || (scriptId ? "Saved version" : "Generate both outputs")}</span></div>
          </section>
          <section className={`script-output-panel script-output-frame ${mobilePanel === "frame" ? "mobile-active" : ""}`} aria-label="Talking frame">
            <header><div><h3>Talking frame</h3><small>Glance at the beats and speak in your own words · {frameSaveState || (frame ? "Saved with this version" : "Not generated")}</small></div><div className="script-frame-actions"><button className="button" type="button" onClick={() => void copyFrame()} disabled={!frameText.trim()} aria-label="Copy talking frame"><Copy size={14} />Copy</button><button className="button" type="button" onClick={() => void rebuildFrame()} disabled={frameBusy || !script.trim()}><RefreshCw size={14} />{frameBusy ? "Building…" : frame ? "Rebuild bullets from this script" : "Generate bullets from this script"}</button></div></header>
            {frameText ? <textarea className="script-editor script-frame-editor" aria-label="Editable talking frame bullets" value={frameText} onChange={(event) => { setFrameText(event.target.value); setFrameDirty(true); }} /> : <div className="script-frame-empty"><p>No bullets yet.</p><span>Generate a script first, then build a talking frame from its ideas and examples.</span></div>}
            <div className="script-footer"><span>{frameText ? `${(frameText.match(/^\s*•/gm) || []).length} cues · ${frameText.trim().split(/\s+/).filter(Boolean).length} words` : "The frame is saved alongside the script version."}</span><span>{frame?.generatedFrom === "script" ? "Built from script" : frame?.generatedFrom === "inputs" ? "Built from your brief" : ""}{frame?.editedByUser ? " · edited" : ""}</span></div>
          </section>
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

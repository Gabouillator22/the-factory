"use client";
import { useFormats } from '../lib/use-formats';
import { Select } from './ui/select'; import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { GlassCard } from "./ui";
import InfoHint from "./ui/info-hint";
import AiCharging from "./ui/ai-charging";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function ScriptStudio({
  pieceId,
  platform,
  format,
  initialScript,
  initialCtaId,
  initialStructureId,
  initialScriptId,
  initialFlags = [],
}: {
  pieceId: string;
  platform: string;
  format: string;
  initialScript: string | null;
  initialCtaId?: string | null;
  initialStructureId?: string | null;
  initialScriptId?: string | null;
  initialFlags?: string[];
}) {
  const { data: lab } = useSWR("/api/script-lab", fetcher);
  const { data: writerSettings } = useSWR("/api/agents/writers", fetcher);
  const [structureId, setStructureId] = useState(initialStructureId || "");
  const [ctaId, setCtaId] = useState(initialCtaId || "");
  const [script, setScript] = useState(initialScript || "");
  const [scriptId, setScriptId] = useState(initialScriptId || "");
  const [flags, setFlags] = useState(initialFlags);
  const [busy, setBusy] = useState(false);
  const [dmBusy, setDmBusy] = useState(false);
  const [saveState, setSaveState] = useState("");
  useEffect(() => {
    const onFramework = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail?.pieceId === pieceId) setStructureId(detail.structureId || ""); };
    const onCta = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail?.pieceId === pieceId) setCtaId(detail.ctaId || ""); };
    window.addEventListener("factory:framework", onFramework);
    window.addEventListener("factory:cta", onCta);
    return () => { window.removeEventListener("factory:framework", onFramework); window.removeEventListener("factory:cta", onCta); };
  }, [pieceId]);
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
  const structures: any[] = lab?.structures || [];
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
  async function generate() {
    setBusy(true);
    try {
      const response = await fetch("/api/agents/generate-script", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pieceId,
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
      toast.success("Script generated");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error";
      toast.error(`Script generation failed: ${detail}. Existing work was left unchanged.`, { duration: 10000 });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div id="script-workspace">
      <GlassCard className="script-studio content-script-editor">
        <div className="section-head">
          <div>
            <p className="eyebrow">SCRIPT</p>
            <h2>Write the script</h2>
          </div>
          <span className="save-state">{saveState}</span>
        </div>
        <div className="script-slots">
          <div>
            <small className="muted">FRAMEWORK</small>
            <div className="script-slot-value"><strong>{structures.find((x) => x.id === structureId)?.name || "Auto"}</strong> <InfoHint>Choose or edit the framework in the Frame section above.</InfoHint></div>
          </div>
          <div>
            <small className="muted">CTA</small>
            <div className="script-slot-value"><strong>{ctaId ? "Set" : "None yet"}</strong> <InfoHint>Choose or edit the call to action in the CTA section above.</InfoHint></div>
          </div>
        </div>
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
            <div className="script-settings-links">
              <a className="text-link agent-settings-link" href="/agents/settings">Agent settings ↗</a>
              <a className="text-link agent-settings-link" href={`/agents/writers/${agentName}`}>Edit agent ↗</a>
              <a className="text-link agent-settings-link" href="/settings/ai">Models & providers ↗</a>
            </div>
          </div>
          <button
            className="button primary"
            onClick={() => generate()}
            disabled={busy}
          >
            {busy ? "Generating…" : script ? "Regenerate script" : "Generate script"}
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
        <div className="script-output-grid">
          <section className="script-output-panel script-output-main" aria-label="Written script">
            <header><div><h3>Script</h3><small>{scriptId ? saveState || "Saved version" : "Ready to generate"}</small></div></header>
            <AiCharging active={busy} label="Writing your script" className="ai-charge-textarea">
              <textarea className="script-editor" value={script} onChange={(e) => setScript(e.target.value)} placeholder="The full written script, ready to read to camera. Changes auto-save." />
            </AiCharging>
            <div className="script-footer"><span>{script.trim() ? script.trim().split(/\s+/).length : 0} words</span><span>{saveState || (scriptId ? "Saved version" : "Generate the script")}</span></div>
          </section>
        </div>
      </GlassCard>
    </div>
  );
}

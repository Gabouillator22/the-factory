"use client";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { GlassCard } from "./ui";
import { Select } from "./ui/select";
import CtaPicker, { CtaItem, kindInfo, CTA_KINDS } from "./cta-picker";
import InfoHint from "./ui/info-hint";
import AiCharging from "./ui/ai-charging";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
type ResourceIdea = { kind: string; name: string; description: string; keyword: string };

export default function CtaPanel({ pieceId, initialCta, initialCtaText = "" }: { pieceId: string; initialCta?: CtaItem | null; initialCtaText?: string }) {
  const { data: lab, mutate: mutateLab } = useSWR("/api/script-lab", fetcher);
  const [cta, setCta] = useState<CtaItem | null>(initialCta || null);
  const [text, setText] = useState(initialCtaText || initialCta?.text || "");
  const [keyword, setKeyword] = useState(initialCta?.keyword || "");
  const [resourceId, setResourceId] = useState(initialCta?.resource?.id || "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ideaBusy, setIdeaBusy] = useState(false);
  const [ideas, setIdeas] = useState<ResourceIdea[]>([]);
  const resources: any[] = lab?.resources || [];
  const info = kindInfo(cta?.kind);

  useEffect(() => { window.dispatchEvent(new CustomEvent("factory:cta", { detail: { pieceId, ctaId: cta?.id || "" } })); }, [cta?.id, pieceId]);

  async function saveField(patch: Record<string, unknown>) {
    if (!cta) return;
    const response = await fetch(`/api/ctas/${cta.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    if (!response.ok) toast.error("Could not save the CTA");
  }

  async function pickCta(item: CtaItem) {
    setCta(item); setText(item.text || ""); setKeyword(item.keyword || ""); setResourceId(item.resource?.id || "");
    const response = await fetch(`/api/pieces/${pieceId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ctaId: item.id, ctaText: item.text || "" }) });
    if (!response.ok) return toast.error("Could not link CTA");
    toast.success("CTA linked");
  }

  async function letAiDecide() {
    setBusy(true);
    try {
      const response = await fetch("/api/agents/generate-cta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pieceId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCta(result.cta); setText(result.cta.text || ""); setKeyword(result.cta.keyword || ""); setResourceId("");
      mutateLab();
      toast.success(result.reason ? `CTA chosen: ${result.reason}` : "CTA generated");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not generate a CTA"); }
    finally { setBusy(false); }
  }

  async function generateResourceIdea() {
    setIdeaBusy(true); setIdeas([]);
    try {
      const response = await fetch("/api/agents/generate-resource-idea", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pieceId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setIdeas(result.ideas || []);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not generate resource ideas"); }
    finally { setIdeaBusy(false); }
  }

  async function useIdea(idea: ResourceIdea) {
    try {
      const response = await fetch("/api/resources", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: idea.name, kind: idea.kind, description: idea.description, keyword: idea.keyword }) });
      const resource = await response.json();
      if (!response.ok) throw new Error(resource.error);
      setResourceId(resource.id); mutateLab();
      if (cta) await saveField({ resourceId: resource.id });
      if (idea.keyword && !keyword) { setKeyword(idea.keyword); if (cta) await saveField({ keyword: idea.keyword }); }
      toast.success(`"${idea.name}" saved as a resource and linked`);
      setIdeas([]);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save the resource"); }
  }

  return (
    <GlassCard className="script-studio cta-card">
      <div className="section-head cta-card-head">
        <div>
          <p className="eyebrow">CTA</p>
          <h2>What you ask for</h2>
        </div>
        <span className="cta-header-actions">
          <button className="button" type="button" onClick={() => setPickerOpen(true)}>Choose a CTA</button>
          <button className="button primary" type="button" disabled={busy} onClick={() => void letAiDecide()}>{busy ? "Deciding…" : "Let AI decide"}</button>
        </span>
      </div>
      {!cta ? (
        busy ? <label className="cta-text-field cta-pending-field">CTA text<AiCharging active label="Choosing CTA text" className="ai-charge-textarea"><textarea readOnly value="" placeholder="AI is preparing the call to action…" /></AiCharging></label>
          : <div className="cta-empty">No CTA selected <span>Choose a template or ask AI to pick one.</span></div>
      ) : (
        <div className="cta-form">
          <div className="cta-kind-note"><strong>{info.label}</strong><InfoHint>{info.hint}</InfoHint></div>
          <label className="cta-keyword">Keyword<input value={keyword} onChange={(event) => setKeyword(event.target.value.toUpperCase())} onBlur={() => void saveField({ keyword: keyword || null })} placeholder="e.g. SYSTEMS" disabled={!info.needsResource} /></label>
          <label className="cta-text-field">CTA text<AiCharging active={busy} label="Choosing CTA text" className="ai-charge-textarea"><textarea value={text} onChange={(event) => setText(event.target.value)} onBlur={() => { void saveField({ text }); void fetch(`/api/pieces/${pieceId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ctaText: text }) }); }} /></AiCharging></label>
          {info.needsResource && (
            <label className="cta-resource">Resource
              <Select value={resourceId} onChange={(event) => { setResourceId(event.target.value); void saveField({ resourceId: event.target.value || null }); }}>
                <option value="">Choose a resource</option>
                {resources.map((item: any) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </Select>
            </label>
          )}
        </div>
      )}
      {info.needsResource && (
        <div className="stage-actions cta-resource-actions">
          <button className="button" type="button" disabled={ideaBusy} onClick={() => void generateResourceIdea()}>{ideaBusy ? "Thinking…" : "Generate resource idea"}</button>
        </div>
      )}
      {(ideas.length > 0 || ideaBusy) && (
        <AiCharging active={ideaBusy} label="Developing resource ideas" className="ai-charge-block">
        <div className="idea-beats" style={{ marginTop: 10 }}>
          {ideas.map((idea, index) => (
            <article className="idea-beat" key={index}>
              <header><span className="muted" style={{ textTransform: "uppercase", fontSize: 11 }}>{idea.kind}</span><strong>{idea.name}</strong></header>
              <p style={{ margin: "4px 0" }}>{idea.description}</p>
              <div className="cue-row"><span className="muted">Keyword: {idea.keyword || "—"}</span><button className="button button-sm" type="button" onClick={() => void useIdea(idea)}>Use this</button></div>
            </article>
          ))}
        </div>
        </AiCharging>
      )}
      <CtaPicker open={pickerOpen} onClose={() => setPickerOpen(false)} ctas={lab?.ctas || []} selectedId={cta?.id || ""} onPick={pickCta} />
    </GlassCard>
  );
}

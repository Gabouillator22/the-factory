"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Copy, RefreshCw } from "lucide-react";
import useSWR from "swr";
import { GlassCard } from "./ui";
import FrameworkPicker from "./framework-picker";
import AiCharging from "./ui/ai-charging";

const fetcher = (url: string) => fetch(url).then((response) => response.json());

type Beat = { name: string; cues: string[]; framework_beat?: string; point?: string };
type Idea = { structureId?: string | null; angle?: string; big_idea?: string; thesis?: string; problem?: string; resolution?: string; beats?: Beat[]; examples?: string[]; cta_keyword?: string; cta_promise?: string };

function render(idea: Idea | null | undefined) {
  if (!idea?.beats?.length) return "";
  const brief = [idea.angle ? `ANGLE: ${idea.angle}` : "", idea.big_idea ? `BIG IDEA: ${idea.big_idea}` : "", idea.resolution ? `LAND THIS: ${idea.resolution}` : ""].filter(Boolean).join("\n");
  const blocks = idea.beats.map((b, i) => [`${i + 1}. ${b.name}`, b.point ? `→ ${b.point}` : "", ...b.cues.map((c) => `    · ${c}`)].filter(Boolean).join("\n"));
  return [brief, ...blocks].filter(Boolean).join("\n\n");
}

// Text -> structure. ANGLE / BIG IDEA / LAND THIS lines form the brief (a field continues on the
// following lines until a blank line); a plain line starts a section; "•" or "-" lines are bullets.
function parse(text: string, base: Idea): Idea {
  const beats: Beat[] = [];
  const brief: Record<string, string> = { angle: "", big_idea: "", resolution: "" };
  let field: string | null = null;
  let current: Beat | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { field = null; continue; }
    const top = line.match(/^(ANGLE|BIG IDEA|LAND THIS):\s*(.*)$/i);
    if (top) { field = top[1].toUpperCase() === "ANGLE" ? "angle" : top[1].toUpperCase() === "BIG IDEA" ? "big_idea" : "resolution"; brief[field] = top[2]; current = null; continue; }
    if (field) { brief[field] = `${brief[field]} ${line}`.trim(); continue; }
    const point = line.match(/^(?:→|->)\s*(.*)$/);
    if (point) {
      if (!current) { current = { name: "", cues: [], framework_beat: base.beats?.[beats.length]?.framework_beat }; beats.push(current); }
      current.point = point[1];
      continue;
    }
    const note = line.match(/^[·•\-*]\s*(.*)$/);
    if (note) {
      if (!current) { current = { name: "", cues: [], framework_beat: base.beats?.[beats.length]?.framework_beat }; beats.push(current); }
      if (note[1]) current.cues.push(note[1]);
    } else { current = { name: line.replace(/^\d+[.)]\s*/, ""), cues: [], framework_beat: base.beats?.[beats.length]?.framework_beat }; beats.push(current); }
  }
  return { ...base, ...brief, beats: beats.filter((b) => b.cues.length || b.point) };
}

export default function FramePanel({ pieceId, initialIdea, initialStructureId = "" }: { pieceId: string; initialIdea?: Idea | null; initialStructureId?: string }) {
  const { data: lab } = useSWR("/api/script-lab", fetcher);
  const [structureId, setStructureId] = useState(initialStructureId || "");
  const structures: Array<{ id: string; name: string; category?: string }> = lab?.structures || [];
  const [idea, setIdea] = useState<Idea>(initialIdea || {});
  const [text, setText] = useState(render(initialIdea));
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [saveState, setSaveState] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stale = Boolean(text.trim() && (idea.structureId || "") !== structureId);
  const bullets = (text.match(/^\s*(→|->)/gm) || []).length;
  const expandedRows = Math.max(8, text.split("\n").reduce((count, line) => count + Math.max(1, Math.ceil(line.length / 76)), 0) + 2);

  function edit(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    setSaveState("Saving…");
    timer.current = setTimeout(async () => {
      try {
        const next = parse(value, idea);
        const response = await fetch(`/api/pieces/${pieceId}/core-idea`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ coreIdea: next }) });
        if (!response.ok) throw new Error((await response.json()).error);
        setIdea(next); setSaveState("Saved");
      } catch { setSaveState("Could not save"); }
    }, 700);
  }

  async function chooseFramework(value: string) {
    setStructureId(value);
    const response = await fetch(`/api/pieces/${pieceId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ structureId: value || null }) });
    if (!response.ok) return toast.error("Could not save the framework");
    window.dispatchEvent(new CustomEvent("factory:framework", { detail: { pieceId, structureId: value } }));
  }

  async function generate() {
    setBusy(true);
    try {
      const response = await fetch("/api/agents/generate-core-idea", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pieceId, instruction: instruction || undefined, structureLibId: structureId || undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setIdea(result.coreIdea); setText(render(result.coreIdea)); setSaveState("Saved");
      toast.success("Bullet points generated");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not generate bullet points"); }
    finally { setBusy(false); }
  }

  return (
    <GlassCard className="frame-panel">
      <p className="eyebrow">FRAME</p>
      <div className="frame-panel-heading"><h3 style={{ margin: "4px 0" }}>The bullet points of this piece</h3><button className="button button-sm frame-panel-expand" type="button" aria-expanded={expanded} aria-controls="piece-talking-points" onClick={() => setExpanded((value) => !value)}>{expanded ? <><ChevronUp size={15} /> Collapse</> : <><ChevronDown size={15} /> Expand</>}</button></div>
      <p className="muted">Pick the structure first, then generate. Edit the bullets freely. The script is built from this frame.</p>
      <div style={{ margin: "8px 0" }}>
        <small className="muted">FRAMEWORK</small>
        <button className="picker-trigger" type="button" onClick={() => setPickerOpen(true)}>{structures.find((item) => item.id === structureId)?.name || "Auto · click to choose and compare frameworks"}</button>
      </div>
      <FrameworkPicker open={pickerOpen} onClose={() => setPickerOpen(false)} structures={structures as any} selectedId={structureId} onPick={(id) => void chooseFramework(id)} />
      {stale && <p className="muted" style={{ color: "var(--warn, var(--ui-color-d9a23c))" }}>These bullets were built for another framework. Use Regenerate to rebuild them; nothing changes until you click.</p>}
      <AiCharging active={busy} label="Generating bullet points" className="ai-charge-textarea">
        <textarea id="piece-talking-points" className={`script-editor frame-panel-editor${expanded ? " is-expanded" : ""}`} rows={expanded ? expandedRows : 7} value={text} onChange={(event) => edit(event.target.value)} placeholder={"No frame yet. Generate it, or write your own:\n1. Section header\n→ the point, one sentence\n    · a note to talk around"} />
      </AiCharging>
      <input value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="Optional direction for the agent (more contrarian, focus on the mistake…)" style={{ width: "100%", marginTop: 8 }} />
      <div className="script-footer" style={{ marginTop: 8, alignItems: "center", gap: 8 }}>
        <span>{bullets} points · {saveState}</span>
        <span style={{ display: "flex", gap: 8 }}>
          <button className="button" type="button" disabled={!text.trim()} onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Frame copied"))}><Copy size={14} />Copy</button>
          <button className="button primary" type="button" disabled={busy} onClick={() => void generate()}><RefreshCw size={14} />{busy ? "Generating…" : text.trim() ? "Regenerate bullet points" : "Generate bullet points"}</button>
        </span>
      </div>
    </GlassCard>
  );
}

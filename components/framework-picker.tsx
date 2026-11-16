"use client";
import { useEffect, useMemo, useState } from "react";
import { Root as Dialog, Portal, Overlay, Close, Content, Description, Title } from "@radix-ui/react-dialog";

type Beat = { name: string; job?: string; rule?: string; words?: string };
export type Framework = { id: string; name: string; category?: string | null; beats?: string | null; template?: string | null; bestForFormats?: string[]; usesCount?: number; spec?: Beat[] | { use_when?: string } | null };

// Plain-language shape of the content, derived from the framework name and category only.
function shapeOf(item: Framework) {
  const name = `${item.name} ${item.category || ""}`.toLowerCase();
  if (/story|journey|challenge|breakthrough|lesson|dream|about me|victory/.test(name)) return { label: "Story", hint: "Tells a narrative arc with a turn. Good when you have a lived moment, a failure or a lesson." };
  if (/list|levels|parts|vs|best|worst|did you know|people/.test(name)) return { label: "Listicle", hint: "Parallel items of equal weight. Good when the idea breaks into several distinct points." };
  if (/step|walkthrough|how-to|action|result|fix/.test(name)) return { label: "Step by step", hint: "Ordered actions or a fix. Good when the viewer should be able to follow and do it." };
  return { label: item.category || "Framework", hint: "" };
}
const beatsOf = (item: Framework): Beat[] => Array.isArray(item.spec) ? item.spec : String(item.beats || "").split("\n").map((line) => ({ name: line.replace(/^\d+\.\s*/, "").trim() })).filter((beat) => beat.name);

export default function FrameworkPicker({ open, onClose, structures, selectedId, onPick }: { open: boolean; onClose: () => void; structures: Framework[]; selectedId: string; onPick: (id: string) => void }) {
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState(selectedId);
  useEffect(() => { if (open) setFocusId(selectedId || structures[0]?.id || ""); }, [open]);
  const categories = useMemo(() => ["", ...Array.from(new Set(structures.map((item) => item.category).filter(Boolean) as string[]))], [structures]);
  const visible = structures.filter((item) => (!category || item.category === category) && (!query || item.name.toLowerCase().includes(query.toLowerCase())));
  const focus = structures.find((item) => item.id === focusId) || null;
  const shape = focus ? shapeOf(focus) : null;
  const beats = focus ? beatsOf(focus) : [];
  const useWhen = focus && focus.spec && !Array.isArray(focus.spec) ? (focus.spec as any).use_when : "";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <Portal>
        <Overlay className="dialog-overlay" />
        <Content className="picker-dialog fw-picker">
          <Close className="dialog-close" aria-label="Close">×</Close>
          <div className="section-head"><div><Title>Choose a framework</Title><Description>Pick the structure of the piece first. Select one on the left to read how it works.</Description></div></div>
          <div className="fw-picker-body">
            <div className="fw-picker-left">
              <div className="picker-tabs">{categories.map((value) => <button key={value || "all"} className={category === value ? "active" : ""} onClick={() => setCategory(value)}>{value || "All"}</button>)}</div>
              <input className="picker-search" placeholder="Search…" value={query} onChange={(event) => setQuery(event.target.value)} />
              <div className="picker-list">
                <button className={`picker-card fw-auto ${focusId === "" ? "active" : ""}`} onClick={() => setFocusId("")}><div className="picker-card-copy"><strong>Auto</strong><span>The agent picks the natural structure</span></div></button>
                {visible.map((item) => <button key={item.id} className={`picker-card ${focusId === item.id ? "active" : ""}`} onClick={() => setFocusId(item.id)}><div className="picker-card-copy"><strong>{item.name}</strong><span>{shapeOf(item).label} · {item.category || "Framework"}{selectedId === item.id ? " · current" : ""}</span></div></button>)}
                {!visible.length && <p className="muted picker-empty">No matching framework.</p>}
              </div>
            </div>
            <div className="fw-picker-right">
              {!focus ? <div className="fw-detail"><h3>Auto</h3><p className="muted">No framework forced. The frame agent chooses the structure that fits the topic (4 to 7 beats). Choose this when you are not sure yet.</p></div> : (
                <div className="fw-detail">
                  <p className="eyebrow">{shape?.label.toUpperCase()}</p>
                  <h3>{focus.name}</h3>
                  {shape?.hint && <p className="muted">{shape.hint}</p>}
                  {useWhen && <p><strong>Use when:</strong> {useWhen}</p>}
                  {!!focus.bestForFormats?.length && <p className="muted">Best for: {focus.bestForFormats.join(", ")}</p>}
                  <h4>Structure, in order</h4>
                  <ol className="fw-beats">
                    {beats.map((beat, index) => <li key={index}><b>{beat.name}</b>{beat.words ? <small> · {beat.words} words</small> : null}{beat.job ? <p>{beat.job}</p> : null}{beat.rule ? <p className="muted">{beat.rule}</p> : null}</li>)}
                  </ol>
                  {focus.template && <><h4>How it sounds (fill in the blanks)</h4><pre className="picker-detail-copy" style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{focus.template}</pre></>}
                </div>
              )}
              <div className="fw-picker-actions"><button className="button primary" type="button" onClick={() => { onPick(focusId); onClose(); }}>{focus ? "Use this framework" : "Use Auto"}</button></div>
            </div>
          </div>
        </Content>
      </Portal>
    </Dialog>
  );
}

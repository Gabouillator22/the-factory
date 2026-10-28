"use client";
import { Select } from './ui/select'; import "../app/carousel-workbench.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Download, History, Library, Loader2, Lock, MessageSquare, Palette, Plus, Send, Sparkles, SlidersHorizontal, Unlock, Upload, X } from "lucide-react";
import { buildSlidePrompt, modeById } from "../lib/studio/shared";
import { PromptDialog } from "./ui/dialogs";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const api = (path: string, body?: unknown, method = body === undefined ? "GET" : "POST") =>
  fetch(`/api/studio/carousel/${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`); return j; });
type Tab = "chat" | "generate" | "history" | "design";

export default function CarouselWorkbench({ id }: { id: string }) {
  const router = useRouter();
  const { data, mutate } = useSWR(`/api/studio/carousel/${id}`, fetcher, { refreshInterval: (d: any) => (d?.slides?.some((s: any) => s.generating) ? 2000 : 0) });
  const { data: hf } = useSWR("/api/virale/higgsfield/status", fetcher, { refreshInterval: 60000 });
  const { data: refData, mutate: mutateRefs } = useSWR(`/api/studio/carousel/${id}/references`, fetcher);
  const [selectedId, setSelectedId] = useState<string>("");
  const [tab, setTab] = useState<Tab>("chat");
  const [library, setLibrary] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null); // null = auto prompt
  const [mode, setMode] = useState("typography");
  const [quality, setQuality] = useState("medium");
  const [resolution, setResolution] = useState("1k");
  const [count, setCount] = useState(1);
  const [refSel, setRefSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [templateName, setTemplateName] = useState(false);

  const slides: any[] = data?.slides || [];
  const slide = slides.find((s) => s.id === selectedId) || slides[0];
  const index = slide ? slides.indexOf(slide) : -1;
  useEffect(() => { if (slides.length && !slides.find((s) => s.id === selectedId)) setSelectedId(slides[0].id); }, [slides, selectedId]);
  useEffect(() => { if (slide) { setMode(slide.mode || "typography"); setPrompt(null); } }, [slide?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const modeDef = modeById(mode);
  const brief = data?.design?.brief || "";
  const autoPrompt = useMemo(() => (slide ? buildSlidePrompt(slide, index, slides.length, brief, data?.carousel?.aspect, refSel.length > 0) : ""), [slide, index, slides.length, brief, data?.carousel?.aspect, refSel.length]);
  const shownPrompt = prompt ?? autoPrompt;

  const go = useCallback((delta: number) => { if (!slides.length) return; const next = slides[Math.min(slides.length - 1, Math.max(0, index + delta))]; if (next) setSelectedId(next.id); }, [slides, index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t?.tagName)) return; if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  async function patchSlide(slideId: string, body: Record<string, unknown>) { await api(`slides/${slideId}`, body, "PATCH"); await mutate(); }
  async function generate(overrides: { prompt?: string; mode?: string; createdBy?: "agent"; note?: string; count?: number } = {}) {
    if (!slide) return;
    if (slide.locked) return toast.error("This slide is locked. Unlock it to generate.");
    setBusy(true);
    try {
      const m = modeById(overrides.mode || mode);
      await api(`slides/${slide.id}/generate`, { prompt: overrides.prompt ?? prompt ?? undefined, mode: m.id, quality, resolution, count: overrides.count ?? count, references: refSel, createdBy: overrides.createdBy, note: overrides.note, aspect: data?.carousel?.aspect });
      toast.success(m.provider === "mock" ? "Placeholder started" : "Sent to Higgsfield");
      await mutate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Generation failed"); } finally { setBusy(false); }
  }
  async function addSlide() { const s = await api(`${id}/slides`, {}); await mutate(); setSelectedId(s.id); setTab("generate"); }
  async function writeSlides() {
    setBusy(true);
    try { const r = await fetch("/api/agents/carousel-writer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ carouselId: id }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Writer failed"); await mutate(); toast.success("Slides written"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Writer failed"); } finally { setBusy(false); }
  }
  async function saveTemplate(name: string) {
    try { await api("templates", { carouselId: id, name }); toast.success("Saved as template"); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save"); }
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const form = new FormData(); Array.from(files).forEach((f) => form.append("files", f));
    const r = await fetch(`/api/studio/carousel/${id}/references`, { method: "POST", body: form });
    if (!r.ok) return toast.error("Upload failed");
    await mutateRefs(); toast.success("Reference added");
  }

  if (!data) return <div className="cw-loading"><Loader2 className="cw-spin" size={20} /> Loading studio…</div>;
  if (data.error) return <div className="cw-loading">{data.error}</div>;
  const refs: any[] = refData?.references || [];
  const credits = hf?.cli?.detail?.match(/([\d.]+) credits/)?.[1];
  const hfReady = hf?.cli?.installed && hf?.cli?.authenticated && !hf?.cli?.needsWorkspace;

  return (
    <div className="cw">
      <header className="cw-head">
        <div className="cw-head-title">
          <Link href="/carrousels" className="cw-back">Carousels</Link>
          <TitleInput value={data.carousel.title || ""} onSave={(title) => api(id, { title }, "PATCH").then(() => mutate())} />
          {data.carousel.piece && <Link href={`/content/${data.carousel.piece.id}`} className="cw-piece">from: {data.carousel.piece.title}</Link>}
        </div>
        <div className="cw-head-actions">
          <span className={`cw-hf ${hfReady ? "ok" : "off"}`} title={hf?.cli?.detail}>{hfReady ? `Higgsfield · ${credits ?? "?"} credits` : "Higgsfield not connected"}</span>
          {!slides.length && <button className="button" disabled={busy} onClick={writeSlides}><Sparkles size={14} /> Write slides</button>}
          <button className="button" onClick={addSlide}><Plus size={14} /> Slide</button>
          <button className="button" onClick={() => setTemplateName(true)}>Save template</button>
          <button className="button" onClick={() => setLibrary(true)}><Library size={14} /> Library</button>
        </div>
      </header>

      <div className="cw-body">
        <aside className="cw-strip" aria-label="Slides">
          {slides.map((s, i) => (
            <div key={s.id} className={`cw-thumb ${s.id === slide?.id ? "active" : ""}`}>
              <button className="cw-thumb-open" onClick={() => setSelectedId(s.id)}>
                <div className="cw-thumb-img">
                  {s.imageUrl ? <img src={s.imageUrl} alt={`Slide ${i + 1}`} /> : <span>{s.headline || "empty"}</span>}
                  {s.generating && <i className="cw-thumb-busy"><Loader2 className="cw-spin" size={14} /></i>}
                </div>
                <small>{i + 1}{s.locked ? " · locked" : ""}{s.status === "failed" ? " · failed" : ""}</small>
              </button>
              <div className="cw-thumb-tools">
                <button aria-label="Move up" disabled={i === 0} onClick={() => patchSlide(s.id, { move: -1 })}><ArrowUp size={12} /></button>
                <button aria-label="Move down" disabled={i === slides.length - 1} onClick={() => patchSlide(s.id, { move: 1 })}><ArrowDown size={12} /></button>
                <button aria-label={s.locked ? "Unlock" : "Lock"} onClick={() => patchSlide(s.id, { locked: !s.locked })}>{s.locked ? <Lock size={12} /> : <Unlock size={12} />}</button>
              </div>
            </div>
          ))}
          <button className="cw-add" onClick={addSlide}><Plus size={16} /> Add slide</button>
        </aside>

        <main className="cw-stage">
          {slide ? (
            <>
              <div className="cw-canvas-row">
                <button className="cw-nav" aria-label="Previous slide" disabled={index <= 0} onClick={() => go(-1)}><ChevronLeft size={22} /></button>
                <div className={`cw-canvas aspect-${(data.carousel.aspect || "4:5").replace(":", "x")}`}>
                  {slide.imageUrl ? <img src={slide.imageUrl} alt={slide.headline || `Slide ${index + 1}`} /> : (
                    <div className="cw-canvas-empty"><strong>{slide.headline || "Empty slide"}</strong><p>{slide.body}</p><small>No image yet. Generate one on the right.</small></div>
                  )}
                  {slide.generating && <div className="cw-canvas-busy"><Loader2 className="cw-spin" size={28} /><span>Generating…</span></div>}
                </div>
                <button className="cw-nav" aria-label="Next slide" disabled={index >= slides.length - 1} onClick={() => go(1)}><ChevronRight size={22} /></button>
              </div>
              <div className="cw-stage-foot">
                <span>Slide {index + 1} / {slides.length}</span>
                {slide.imageUrl && <a className="button" href={slide.imageUrl} download={`slide-${index + 1}.png`}><Download size={14} /> Download</a>}
              </div>
            </>
          ) : (
            <div className="cw-canvas-empty big"><strong>No slides yet</strong><p>Write them with the carousel writer, or add one by hand.</p><div><button className="button primary" disabled={busy} onClick={writeSlides}><Sparkles size={14} /> Write slides</button> <button className="button" onClick={addSlide}>Add slide</button></div></div>
          )}
        </main>

        <section className="cw-side">
          <nav className="cw-tabs" role="tablist">
            {([["chat", "Chat", MessageSquare], ["generate", "Generate", SlidersHorizontal], ["history", "History", History], ["design", "Design", Palette]] as const).map(([key, label, Icon]) => (
              <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}><Icon size={14} />{label}</button>
            ))}
          </nav>
          <div className="cw-panel">
            {tab === "chat" && <ChatPanel id={id} data={data} slide={slide} index={index} refSel={refSel} onChanged={mutate}
              onUse={(p: any) => { setPrompt(p.prompt); setMode(p.mode); setTab("generate"); }}
              onGenerate={(p: any) => generate({ prompt: p.prompt, mode: p.mode, createdBy: "agent", note: p.title, count: 1 })}
              onCopy={async (p: any) => { if (slide) { await patchSlide(slide.id, { headline: p.headline, body: p.body }); toast.success("Copy applied"); } }} />}
            {tab === "generate" && slide && (
              <div className="cw-form">
                <h3>Slide {index + 1}</h3>
                <label>Headline<AutoText value={slide.headline || ""} rows={2} onSave={(headline) => patchSlide(slide.id, { headline })} /></label>
                <label>Supporting text<AutoText value={slide.body || ""} rows={3} onSave={(body) => patchSlide(slide.id, { body })} /></label>
                <label>Layout notes (optional)<AutoText value={slide.layoutNotes || ""} rows={2} onSave={(layoutNotes) => patchSlide(slide.id, { layoutNotes })} /></label>
                <label>Generation mode
                  <Select value={mode} onChange={(e) => setMode(e.target.value)}>{data.modes.map((m: any) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
                  <small>{modeDef.hint}</small>
                </label>
                {modeDef.gptParams && (
                  <div className="cw-row">
                    <label>Quality<Select value={quality} onChange={(e) => setQuality(e.target.value)}><option value="low">low</option><option value="medium">medium</option><option value="high">high</option></Select></label>
                    <label>Resolution<Select value={resolution} onChange={(e) => setResolution(e.target.value)}><option value="1k">1k</option><option value="2k">2k</option></Select></label>
                  </div>
                )}
                <label>Image prompt {prompt !== null && <button type="button" className="cw-link" onClick={() => setPrompt(null)}>reset to auto</button>}
                  <textarea rows={9} value={shownPrompt} onChange={(e) => setPrompt(e.target.value)} />
                </label>
                <div className="cw-refs">
                  <span className="cw-label">References for this generation</span>
                  <div className="cw-ref-list">
                    {refs.map((r) => <button key={r.rel} type="button" className={refSel.includes(r.rel) ? "on" : ""} onClick={() => setRefSel((cur) => (cur.includes(r.rel) ? cur.filter((x) => x !== r.rel) : [...cur, r.rel]))}><img src={r.url} alt="" />{refSel.includes(r.rel) && <Check size={14} />}</button>)}
                    <label className="cw-upload"><Upload size={16} /><input type="file" accept="image/*" multiple onChange={(e) => upload(e.target.files)} /></label>
                  </div>
                  {refSel.length > 0 && modeDef.id !== "style" && <small>Tip: Nano Banana Pro follows references most closely.</small>}
                </div>
                <div className="cw-row cw-gen">
                  <label>Variants<Select value={count} onChange={(e) => setCount(Number(e.target.value))}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></Select></label>
                  <button className="button primary" disabled={busy || slide.locked} onClick={() => generate()}>{busy ? <Loader2 className="cw-spin" size={14} /> : <Sparkles size={14} />} {modeDef.provider === "mock" ? "Make placeholder" : "Generate with Higgsfield"}</button>
                </div>
                {!hfReady && modeDef.provider !== "mock" && <p className="cw-warn">Higgsfield is not connected. Run <code>higgsfield auth login</code> and <code>higgsfield workspace set</code>, or use the placeholder mode.</p>}
              </div>
            )}
            {tab === "history" && slide && <HistoryPanel slide={slide} onRestore={async (vid) => { await api(`versions/${vid}/restore`, {}); await mutate(); toast.success("Version restored"); }} onReuse={(v) => { setPrompt(v.prompt?.prompt || null); setMode(v.prompt?.mode || "typography"); setTab("generate"); }} />}
            {tab === "design" && <DesignPanel id={id} data={data} refs={refs} onChanged={mutate} onUpload={upload} />}
          </div>
        </section>
      </div>

      <PromptDialog open={templateName} title="Save as template" label="Template name" initial={data?.carousel?.title || ""} confirmLabel="Save template" onClose={() => setTemplateName(false)} onConfirm={saveTemplate} />
      {library && <LibraryDrawer currentId={id} onClose={() => setLibrary(false)} onOpen={(cid) => router.push(`/carrousels/${cid}/studio`)} />}
    </div>
  );
}

function TitleInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <input className="cw-title" value={v} placeholder="Untitled carousel" onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />;
}

// Debounced autosave textarea (re-syncs when the slide changes).
function AutoText({ value, rows, onSave }: { value: string; rows: number; onSave: (v: string) => void }) {
  const [v, setV] = useState(value); const last = useRef(value); const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { setV(value); last.current = value; }, [value]);
  const flush = (next: string) => { if (t.current) clearTimeout(t.current); if (next !== last.current) { last.current = next; onSave(next); } };
  return <textarea rows={rows} value={v} onChange={(e) => { setV(e.target.value); if (t.current) clearTimeout(t.current); const n = e.target.value; t.current = setTimeout(() => flush(n), 800); }} onBlur={() => flush(v)} />;
}

function ChatPanel({ id, data, slide, index, refSel, onChanged, onUse, onGenerate, onCopy }: any) {
  const [text, setText] = useState(""); const [sending, setSending] = useState(false); const [dismissed, setDismissed] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [data.chat.length, sending]);
  async function send(message = text) {
    if (!message.trim() || sending) return;
    setSending(true); setText("");
    try { await api(`${id}/chat`, { message, slideId: slide?.id }); await onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "The agent did not answer"); setText(message); }
    finally { setSending(false); }
  }
  const suggestions = slide ? ["Give me 3 design options for this slide", "Make the hook hit harder", "Add a simple diagram or accent", "Rewrite the text, shorter"] : ["What would make this carousel better?"];
  return (
    <div className="cw-chat">
      <div className="cw-chat-log">
        {!data.chat.length && <div className="cw-hint"><strong>Work with the agent on {slide ? `slide ${index + 1}` : "this carousel"}.</strong><p>It proposes designs, elements and copy. Nothing is generated until you validate an option.</p><div className="cw-suggest">{suggestions.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div></div>}
        {data.chat.map((m: any) => (
          <div key={m.id} className={`cw-msg ${m.role}`}>
            <p>{m.content}</p>
            {m.proposals?.filter((p: any) => !dismissed.includes(p.id)).map((p: any) => (
              <div key={p.id} className="cw-proposal">
                <div><span className={`cw-kind ${p.kind}`}>{p.kind}</span><strong>{p.title}</strong></div>
                <p>{p.description}</p>
                {p.kind === "copy" ? <blockquote><b>{p.headline}</b><br />{p.body}</blockquote> : <details><summary>Prompt · {modeById(p.mode).label}</summary><pre>{p.prompt}</pre></details>}
                <div className="cw-proposal-actions">
                  {p.kind === "copy" ? <button className="button primary" onClick={() => onCopy(p)}>Apply copy</button> : <button className="button primary" onClick={() => onGenerate(p)}><Sparkles size={13} /> Validate &amp; generate</button>}
                  {p.kind !== "copy" && <button className="button" onClick={() => onUse(p)}>Edit prompt</button>}
                  <button className="cw-icon" aria-label="Dismiss" onClick={() => setDismissed((d) => [...d, p.id])}><X size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        ))}
        {sending && <div className="cw-msg assistant"><p><Loader2 className="cw-spin" size={14} /> Thinking…</p></div>}
        <div ref={endRef} />
      </div>
      <form className="cw-chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea rows={2} value={text} placeholder={slide ? `Ask about slide ${index + 1}…` : "Ask about the carousel…"} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="button primary" disabled={sending || !text.trim()} aria-label="Send"><Send size={15} /></button>
      </form>
    </div>
  );
}

function HistoryPanel({ slide, onRestore, onReuse }: { slide: any; onRestore: (id: string) => void; onReuse: (v: any) => void }) {
  if (!slide.versions.length) return <div className="cw-hint"><strong>No generations yet</strong><p>Every image you generate for this slide is kept here so you can compare and go back.</p></div>;
  return (
    <div className="cw-history">
      {slide.versions.map((v: any) => {
        const g = v.generation; const current = v.id === slide.currentVersionId;
        return (
          <article key={v.id} className={`cw-version ${current ? "current" : ""}`}>
            <div className="cw-version-img">{g?.imageUrl ? <a href={g.imageUrl} target="_blank" rel="noreferrer"><img src={g.imageUrl} alt={`Version ${v.version}`} /></a> : <span>{g?.status === "failed" ? "failed" : "…"}</span>}</div>
            <div className="cw-version-body">
              <strong>v{v.version}{current ? " · current" : ""}</strong>
              <small>{modeById(v.prompt?.mode).label} · {v.createdBy === "agent" ? "agent" : "you"} · {new Date(v.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</small>
              {v.note && <small>{v.note}</small>}
              {g?.status === "failed" && <small className="cw-err">{(g.error || "Generation failed").slice(0, 140)}</small>}
              {g && ["queued", "running"].includes(g.status) && <small>{g.status}…</small>}
              <details><summary>Prompt</summary><pre>{v.prompt?.prompt}</pre></details>
              <div className="cw-version-actions">
                {g?.imageUrl && !current && <button className="button" onClick={() => onRestore(v.id)}>Use this</button>}
                <button className="button" onClick={() => onReuse(v)}>Reuse prompt</button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function DesignPanel({ id, data, refs, onChanged, onUpload }: any) {
  const [soul, setSoul] = useState(data.design.soulId || "");
  return (
    <div className="cw-form">
      <h3>Carousel design</h3>
      <label>Design brief<small>Applied to every slide you generate. Describe the look once.</small><AutoText value={data.design.brief} rows={8} onSave={(brief) => api(id, { brief }, "PATCH").then(() => onChanged())} /></label>
      <label>Format<Select value={data.carousel.aspect} onChange={(e) => api(id, { aspect: e.target.value }, "PATCH").then(() => onChanged())}><option value="4:5">4:5 portrait (Instagram standard)</option><option value="1:1">1:1 square</option><option value="3:4">3:4 portrait</option></Select></label>
      <label>Soul ID (optional, for photo mode)<input value={soul} placeholder="Paste your Higgsfield Soul ID" onChange={(e) => setSoul(e.target.value)} onBlur={() => soul !== data.design.soulId && api(id, { soulId: soul }, "PATCH").then(() => onChanged())} /></label>
      <div className="cw-refs"><span className="cw-label">Reference library for this carousel</span>
        <div className="cw-ref-list">{refs.map((r: any) => <span key={r.rel} className="cw-ref-static"><img src={r.url} alt="" /></span>)}<label className="cw-upload"><Upload size={16} /><input type="file" accept="image/*" multiple onChange={(e) => onUpload(e.target.files)} /></label></div>
        <small>Pick which references to use per generation in the Generate tab.</small>
      </div>
    </div>
  );
}

function LibraryDrawer({ currentId, onClose, onOpen }: { currentId: string; onClose: () => void; onOpen: (id: string) => void }) {
  const { data: lib } = useSWR("/api/studio/carousel/library", fetcher);
  const { data: tpl } = useSWR("/api/studio/carousel/templates", fetcher);
  async function useTemplate(templateId: string) { try { const r = await api("templates/apply", { templateId }); onOpen(r.carouselId); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not apply"); } }
  async function blank() { const r = await fetch("/api/carousels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "New carousel", archetype: "System" }) }); const c = await r.json(); onOpen(c.id); }
  return (
    <div className="cw-drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="cw-drawer" role="dialog" aria-label="Library">
        <header><h2>Library</h2><button className="cw-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        <div className="cw-drawer-body">
          <section><div className="cw-drawer-sec"><h3>Templates</h3><button className="button" onClick={blank}>+ Blank carousel</button></div>
            {!tpl?.templates?.length ? <p className="cw-muted">No templates yet. Use “Save template” in the studio header to keep a structure and look.</p> : tpl.templates.map((t: any) => (
              <div key={t.id} className="cw-lib-row"><div><strong>{t.name}</strong><small>{t.slides?.length || 0} slides · {t.archetype}</small></div><button className="button" onClick={() => useTemplate(t.id)}>Use</button></div>
            ))}
          </section>
          <section><h3>Your carousels</h3>
            {!lib ? <p className="cw-muted">Loading…</p> : <div className="cw-lib-grid">{lib.carousels.map((c: any) => (
              <button key={c.id} className={`cw-lib-card ${c.id === currentId ? "current" : ""}`} onClick={() => onOpen(c.id)}>
                <div className="cw-lib-cover">{c.cover ? <img src={c.cover} alt="" /> : <span>{c.headline || "no image yet"}</span>}</div>
                <strong>{c.title || "Untitled"}</strong><small>{c.slides} slides{c.pieceTitle ? ` · ${c.pieceTitle}` : ""}</small>
              </button>
            ))}</div>}
          </section>
        </div>
      </aside>
    </div>
  );
}

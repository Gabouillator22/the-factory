"use client";
import { useEffect, useState } from "react";
import { mutate } from "swr";
import { Camera, Check, ImageIcon, RefreshCw, X } from "lucide-react";
import { useGtaOverlayStore } from "../lib/gta/overlay-store";
import { CAPTURE_CATEGORIES, categoryForCaptureKind, type CaptureCategory } from "../lib/lifesium/capture-policy";

export type CaptureDetail = { kind?: string; missionId?: string; habitId?: string; phase?: "start" | "proof"; title?: string; dailyProof?: boolean };
type Suggestion = { type: "habit" | "mission"; id: string; label: string; confidence: number };
type Capture = { id: string; kind: string; confidence: number | string; analysis: { category?: CaptureCategory; suggestions?: Suggestion[]; flags?: string[]; phase?: string; error?: string; extracted?: Record<string, unknown> } };
type Step = "pick" | "busy" | "result" | "done";

const FLAG_TEXT: Record<string, string> = { vision_unavailable: "The photo checker is offline right now. Try again in a minute.", unreadable_analysis: "The checker could not read this photo.", screenshot: "This looks like a screenshot of a photo.", stock_photo: "This does not look like a real photo.", date_mismatch: "The date on the photo does not match today.", too_dark: "The photo is too dark." };

async function shrink(file: File): Promise<Blob> {
  try {
    const url = URL.createObjectURL(file);
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = url; });
    const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("compress")), "image/jpeg", 0.8));
  } catch { return file; }
}
const position = () => new Promise<{ lat: number; lng: number } | null>((resolve) => { if (!navigator.geolocation) return resolve(null); navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(null), { timeout: 2500, maximumAge: 60000 }); });

export function CaptureSheet() {
  const [open, setOpen] = useState(false);
  const [ctx, setCtx] = useState<CaptureDetail>({});
  const [kind, setKind] = useState<CaptureCategory | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [error, setError] = useState("");
  const [capture, setCapture] = useState<Capture | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [summary, setSummary] = useState<string[]>([]);
  const enqueue = useGtaOverlayStore((state) => state.enqueue);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = ((event as CustomEvent).detail || {}) as CaptureDetail;
      const category = categoryForCaptureKind(detail.kind);
      setCtx(detail); setKind(detail.kind ? category : null); setStep("pick"); setError(""); setCapture(null); setPicked([]); setSummary([]); setOpen(true);
    };
    window.addEventListener("factory:open-capture", onOpen);
    return () => window.removeEventListener("factory:open-capture", onOpen);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, []);

  async function onFile(file?: File | null) {
    if (!file) return;
    setError(""); setStep("busy");
    try {
      const [blob, where] = await Promise.all([shrink(file), ctx.missionId ? position() : Promise.resolve(null)]);
      const form = new FormData();
      form.append("file", blob, "photo.jpg");
      if (kind) form.append("category", kind);
      form.append("phase", ctx.phase || "proof");
      if (ctx.missionId) form.append("missionId", ctx.missionId);
      if (ctx.habitId) form.append("habitId", ctx.habitId);
      if (where) { form.append("lat", String(where.lat)); form.append("lng", String(where.lng)); }
      const response = await fetch("/api/lifesium/captures", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "The photo could not be checked.");
      if (ctx.dailyProof) {
        const proofResponse = await fetch("/api/lifesium/day/proof", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ captureId: body.id }) });
        const proofBody = await proofResponse.json();
        if (!proofResponse.ok) throw new Error(proofBody.error || "Today's proof could not be saved.");
        setSummary(["Today's proof saved."]);
        setStep("done");
        void mutate(() => true);
        window.dispatchEvent(new Event("factory:daily-proof-updated"));
        window.setTimeout(() => setOpen(false), 1800);
        return;
      }
      setCapture(body);
      setPicked([]);
      setStep("result");
    } catch (reason: any) { setError(reason?.message || "Something went wrong. Try again."); setStep("pick"); }
  }

  async function confirm() {
    if (!capture) return;
    setError("");
    const suggestions = (capture.analysis.suggestions || []).filter((s) => picked.includes(`${s.type}:${s.id}`)).map((s) => ({ type: s.type, id: s.id }));
    const response = await fetch(`/api/lifesium/captures/${capture.id}/apply`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ suggestions }) });
    const body = await response.json();
    if (!response.ok) { setError(body.error || "Nothing could be validated."); return; }
    const lines: string[] = [];
    for (const item of body.applied || []) {
      if (item.type === "mission_start") lines.push(`Start recorded: ${item.title}`);
      if (item.type === "habit") lines.push(`${item.title} validated${item.xp ? ` · +${item.xp} XP` : ""}`);
      if (item.type === "mission") { lines.push(`${item.title} passed · +${item.xp} XP`); enqueue({ scene: "mission_passed", title: "MISSION PASSED", subtitle: item.title, xp: item.xp, points: item.points, verified: true }); }
    }
    setSummary(lines); setStep("done");
    void mutate(() => true);
    window.setTimeout(() => setOpen(false), 2200);
  }

  if (!open) return null;
  const suggestions = capture?.analysis.suggestions || [];
  const confidence = Number(capture?.confidence || 0);
  const flags = capture?.analysis.flags || [];
  const title = ctx.title || (ctx.phase === "start" ? "Start photo" : "Capture");
  return <div className="capture-sheet-backdrop" role="presentation" onClick={() => step !== "busy" && setOpen(false)}>
    <section className="capture-sheet glass" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
      <header><div><p className="eyebrow">{ctx.phase === "start" ? "MISSION START" : ctx.missionId ? "MISSION PROOF" : ctx.habitId ? "HABIT PROOF" : "CAPTURE"}</p><h2>{title}</h2></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setOpen(false)}><X size={22} /></button></header>
      {step === "pick" && <>
        {ctx.phase === "start" ? <p className="muted">Show where you are and what you are about to do. The checker records the start; the reward comes at the finish.</p> : ctx.missionId ? <p className="muted">Show the result. The checker compares it with what this mission asks for.</p> : null}
        {!ctx.missionId && !ctx.habitId && <div className="capture-kinds" role="radiogroup" aria-label="Choose what this photo is about">{CAPTURE_CATEGORIES.map((value) => <button key={value} type="button" role="radio" aria-checked={kind === value} className={kind === value ? "is-on" : ""} onClick={() => setKind(value)}>{value}</button>)}</div>}
        <label className="button primary capture-sheet-main"><Camera size={20} /> Take photo<input type="file" accept="image/*" capture="environment" onChange={(event) => void onFile(event.target.files?.[0])} /></label>
        <label className="button capture-sheet-alt"><ImageIcon size={18} /> Choose from library<input type="file" accept="image/*" onChange={(event) => void onFile(event.target.files?.[0])} /></label>
        {error && <p className="error" role="alert">{error}</p>}
      </>}
      {step === "busy" && <div className="capture-sheet-busy" role="status"><span className="live-indicator-dot" /><p>Checking your photo…</p><small className="muted">The checker reads it. About ten seconds.</small></div>}
      {step === "result" && capture && <>
        <p className="muted">Your category: <strong>{capture.analysis.category || capture.kind}</strong> · photo confidence {Math.round(confidence * 100)}%</p>
        <div className="capture-confidence" aria-hidden="true"><i style={{ width: `${Math.round(confidence * 100)}%` }} /></div>
        {flags.map((flag) => FLAG_TEXT[flag] ? <p key={flag} className="muted">{FLAG_TEXT[flag]}</p> : null)}
        {capture.analysis.phase === "start" && confidence >= 0.4 ? <p>Ready to record the start of this mission.</p> : null}
        {suggestions.length ? <><p className="muted">Possible matches for {capture.analysis.category || capture.kind}. Select only what you want to validate.</p><ul className="capture-suggestions">{suggestions.map((s) => <li key={`${s.type}:${s.id}`}><label><input type="checkbox" checked={picked.includes(`${s.type}:${s.id}`)} disabled={confidence < 0.6} onChange={(event) => setPicked((now) => event.target.checked ? [...now, `${s.type}:${s.id}`] : now.filter((id) => id !== `${s.type}:${s.id}`))} /> Validates {s.type}: <b>{s.label}</b></label></li>)}</ul></> : capture.analysis.phase !== "start" && <p>This photo does not validate anything in the selected category. Retake it or change the category.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="life-actions">
          {(capture.analysis.phase === "start" ? confidence >= 0.4 : picked.length > 0) && <button className="button primary" type="button" onClick={() => void confirm()}><Check size={18} /> Confirm</button>}
          <button className="button" type="button" onClick={() => { setStep("pick"); setCapture(null); setError(""); }}><RefreshCw size={16} /> Retake</button>
        </div>
      </>}
      {step === "done" && <div className="capture-sheet-done" role="status"><Check size={30} />{summary.map((line) => <p key={line}>{line}</p>)}</div>}
    </section>
  </div>;
}

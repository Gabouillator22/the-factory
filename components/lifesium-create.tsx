"use client";
import { FormEvent, useState } from "react";
import { Plus } from "lucide-react";

const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function NewHabitForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState(""); const [category, setCategory] = useState("discipline"); const [proof, setProof] = useState("photo");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await post("/api/lifesium/habits", { name, category, proof });
    setBusy(false);
    if (!response.ok) { setError((await response.json().catch(() => ({}))).error || "The habit could not be created."); return; }
    setName(""); onCreated();
  }
  return <details className="life-create glass"><summary><Plus size={16} /> New habit</summary>
    <form onSubmit={submit}>
      <label>Name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Cold shower, read 30 minutes…" /></label>
      <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}>{["gym", "cardio", "nutrition", "sleep", "stress", "sun", "business", "discipline", "learning", "other"].map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Proof<select value={proof} onChange={(event) => setProof(event.target.value)}><option value="photo">Photo, checked by the agent</option><option value="note">Note (unverified, small XP)</option><option value="none">One tap</option></select></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy || !name.trim()} type="submit">{busy ? "Creating…" : "Create habit"}</button>
      <small className="muted">A streak counts consecutive days with a logged habit. A missed day resets it, rank is never lost.</small>
    </form></details>;
}

export function NewMissionForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState(""); const [brief, setBrief] = useState(""); const [domain, setDomain] = useState("discipline");
  const [type, setType] = useState("side"); const [giverKey, setGiverKey] = useState("questgiver"); const [proof, setProof] = useState("photo");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await post("/api/lifesium/missions", { title, brief, domain, type, giverKey, proof });
    setBusy(false);
    if (!response.ok) { setError((await response.json().catch(() => ({}))).error || "The mission could not be created."); return; }
    setTitle(""); setBrief(""); onCreated();
  }
  return <details className="life-create glass"><summary><Plus size={16} /> New mission</summary>
    <form onSubmit={submit}>
      <label>Title<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Cold Call, Sunset Run…" /></label>
      <label>What counts as done<textarea maxLength={400} value={brief} onChange={(event) => setBrief(event.target.value)} placeholder="One sentence the checker can verify on a photo." /></label>
      <label>Domain<select value={domain} onChange={(event) => setDomain(event.target.value)}>{["business", "gym", "health", "discipline", "content", "social", "learning", "money", "systems"].map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="side">Side</option><option value="challenge">Challenge</option><option value="daily">Daily</option></select></label>
      <label>Given by<select value={giverKey} onChange={(event) => setGiverKey(event.target.value)}>{["questgiver", "operator", "goggins", "lav", "healer", "jocko", "creator", "mentor"].map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Proof<select value={proof} onChange={(event) => setProof(event.target.value)}><option value="photo">Photo at the finish</option><option value="two_photos">Start and finish photos</option><option value="note">Note (half XP)</option></select></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy || !title.trim()} type="submit">{busy ? "Creating…" : "Create mission"}</button>
      <small className="muted">Missions you create are worth 25 XP. They start as proposed: accept one to take its start photo.</small>
    </form></details>;
}

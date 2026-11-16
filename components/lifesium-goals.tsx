"use client";
import { useEffect, useState } from "react";
import { CastFace } from "./gta/cast-face";
import { GlassCard } from "./ui";

type Goal = { id: string; key: string; metric: string; target: number; direction: string; horizonMonths: number; castKey: string; note: string | null };
const labels: Record<string, string> = { active_clients: "Active clients", mrr_cents: "Monthly recurring revenue (€ cents)", body_fat_pct: "Body fat (%)", weight_kg: "Weight (kg)", total_balance_cents: "Savings (€ cents)", streak_days: "Morning protocol streak (days)" };
export default function LifesiumGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function refresh() { const response = await fetch("/api/lifesium/goals"); if (response.ok) setGoals(await response.json()); }
  useEffect(() => { void refresh(); }, []);
  async function save(goal: Goal) {
    setSaving(goal.key); setMessage("");
    const response = await fetch("/api/lifesium/goals", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: goal.key, target: goal.target, direction: goal.direction }) });
    setSaving(null); setMessage(response.ok ? "Goal saved." : "Could not save this goal.");
  }
  return <div className="lifesium-page"><header className="page-head"><div><p className="eyebrow">LIFE · CHARACTER</p><h1>Goals</h1><p className="muted">Set the real targets behind your story missions.</p></div></header>
    <div className="life-goals-list">{goals.map((goal) => <GlassCard className="life-card life-goal-row" key={goal.id}><CastFace keyName={goal.castKey} size={44}/><div className="life-goal-copy"><h2>{labels[goal.metric] || goal.metric}</h2><p className="muted">{goal.note || `${goal.horizonMonths} month target`}</p><div className="life-goal-controls"><label>Target<input type="number" min="0" step="any" value={goal.target} onChange={(event) => setGoals((current) => current.map((item) => item.id === goal.id ? { ...item, target: Number(event.target.value) } : item))}/></label><label>Direction<select value={goal.direction} onChange={(event) => setGoals((current) => current.map((item) => item.id === goal.id ? { ...item, direction: event.target.value } : item))}><option value="above">Reach or exceed</option><option value="below">Reach or go below</option></select></label><button className="button primary" disabled={saving === goal.key} onClick={() => void save(goal)}>{saving === goal.key ? "Saving…" : "Save target"}</button></div></div></GlassCard>)}{!goals.length && <GlassCard className="life-card">Loading goals…</GlassCard>}</div>
    <p className="muted" role="status">{message}</p>
  </div>;
}

"use client";

import { FormEvent, useState } from "react";
import { ArrowUp, Check, LoaderCircle, X } from "lucide-react";
import { FactoryShell } from "./factory-shell";
import { CastFace } from "./gta/cast-face";

type ChatMessage = { role: "user" | "assistant"; text: string };
type ProposedAction = Record<string, unknown> & { type: string; title?: string };
const actionNames: Record<string, string> = { create_task: "Create task", update_task: "Update task", create_mission: "Add mission", update_goal: "Adjust goal", create_calendar_event: "Add calendar event" };

function actionSummary(action: ProposedAction) {
  const lines = [String(action.title || "")];
  if (action.description) lines.push(String(action.description));
  if (action.dueDate) lines.push(`Due ${String(action.dueDate)}`);
  if (action.start) lines.push(`Starts ${String(action.start)}`);
  if (action.metric) lines.push(`${String(action.metric)} → ${String(action.target)} ${String(action.direction || "")}`);
  if (action.domain) lines.push(`${String(action.domain)} · ${String(action.xp || 0)} XP`);
  if (action.priority) lines.push(`Priority: ${String(action.priority)}`);
  return lines.filter(Boolean);
}

export function AlfredAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", text: "Good morning. I can help plan your day, create missions, manage Factory tasks, tune your goals, and schedule Calendar events. I will show every change for your approval before applying it." }]);
  const [pending, setPending] = useState<ProposedAction[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || busy) return;
    const next = [...messages, { role: "user" as const, text: message }];
    setMessages(next); setInput(""); setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/lifesium/alfred", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, history: messages }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Alfred is unavailable right now.");
      setMessages([...next, { role: "assistant", text: String(data.reply || "Understood.") }]);
      setPending(data.actions || []);
    } catch (error) {
      setMessages([...next, { role: "assistant", text: error instanceof Error ? error.message : "Alfred is unavailable right now." }]);
    } finally { setBusy(false); }
  }

  async function apply(action: ProposedAction, index: number) {
    setNotice("");
    const response = await fetch("/api/lifesium/alfred/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action) });
    const result = await response.json();
    if (!response.ok) { setNotice(result.error || "Could not apply this action."); return; }
    setPending((items) => items.filter((_, i) => i !== index));
    setNotice(`${actionNames[action.type] || "Change"} applied${action.type === "create_calendar_event" && result.syncedToGoogle === false ? " to the local calendar; connect Google Calendar to sync it" : ""}.`);
  }

  return <FactoryShell><main className="lifesium-page alfred-page">
    <header className="alfred-hero glass"><CastFace keyName="alfred" size={88} alt="Alfred"/><div><p className="eyebrow">LIFESIUM · PERSONAL OPERATIONS</p><h1>Alfred</h1><p className="muted">Your private GPT aide for the day, the campaign, and the work behind it.</p></div><span className="alfred-live">READY</span></header>
    <div className="alfred-layout"><section className="glass alfred-chat" aria-label="Chat with Alfred"><div className="alfred-conversation" aria-live="polite">{messages.map((message, index) => <article className={`alfred-message ${message.role}`} key={`${message.role}-${index}`}>{message.role === "assistant" && <CastFace keyName="alfred" size={44} alt="Alfred"/>}<p>{message.text}</p></article>)}{busy && <div className="alfred-working"><LoaderCircle size={18} className="alfred-spinner"/> Alfred is thinking…</div>}</div>
      <form className="alfred-composer" onSubmit={send}><textarea aria-label="Message Alfred" placeholder="Plan my day, add a mission, update a goal…" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={2}/><button className="button primary" type="submit" disabled={busy || !input.trim()} aria-label="Send message"><ArrowUp size={18}/></button></form>
    </section>
    <aside className="glass alfred-actions"><p className="eyebrow">REVIEW BEFORE ACTION</p><h2>Proposed changes</h2><p className="muted">Alfred drafts changes. Nothing is written until you approve it.</p>{pending.length === 0 ? <div className="alfred-empty"><CastFace keyName="alfred" size={52} alt="Alfred"/><p>Ask Alfred to create a task or mission, adjust an active goal, or schedule an event. Changes will appear here first.</p></div> : <div className="alfred-action-list">{pending.map((action, index) => <article className="alfred-action-card" key={`${action.type}-${index}`}><p className="eyebrow">{actionNames[action.type] || action.type}</p>{actionSummary(action).map((line, i) => <p key={i}>{line}</p>)}<div className="life-actions"><button className="button primary" type="button" onClick={() => void apply(action, index)}><Check size={15}/>Approve</button><button className="button" type="button" onClick={() => setPending((items) => items.filter((_, i) => i !== index))}><X size={15}/>Dismiss</button></div></article>)}</div>}{notice && <p className="alfred-notice" role="status">{notice}</p>}</aside></div>
  </main></FactoryShell>;
}

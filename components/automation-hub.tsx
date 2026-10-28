"use client";
import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { ArrowRight, Bot, ChartNoAxesCombined, CircleHelp, ContactRound, Inbox, MessageSquareText, Plus, Radio, Workflow } from "lucide-react";

const get = (url: string) => fetch(url).then((r) => r.json());
const sections = [
  ["Automations", "/automation", Workflow], ["Inbox", "/automation/inbox", Inbox], ["Contacts", "/automation/contacts", ContactRound], ["AI Manager", "/automation/ai", Bot], ["Broadcasts", "/automation/broadcasts", Radio], ["Growth", "/automation/growth", ChartNoAxesCombined],
] as const;

export default function AutomationHub() {
  const { data, mutate } = useSWR("/api/automation", get);
  const { data: contacts } = useSWR("/api/contacts", get);
  const [templates, setTemplates] = useState<any[]>([]); const [busy, setBusy] = useState(""); const [notice, setNotice] = useState("");
  async function createFrom(template?: any) {
    setBusy(template?.id || "blank"); setNotice("");
    try {
      const response = await fetch("/api/automation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: template?.name || "New Instagram automation", triggerType: template?.triggerType || "keyword", triggerConfig: template?.triggerConfig || { keywords: [] }, followerGate: template?.followerGate || false, flow: template?.flow || { nodes: [], edges: [] } }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not create automation");
      window.location.href = `/automation/${result.automation.id}`;
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create automation"); }
    finally { setBusy(""); }
  }
  async function useTemplate(id: string) { setBusy(id); setNotice(""); try { const result = await get("/api/automation/templates"); setTemplates(result.templates || []); const template = (result.templates || []).find((item: any) => item.id === id); if (template) await createFrom(template); else throw new Error("That template is unavailable."); } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load this pattern"); } finally { setBusy(""); } }
  const items = data?.automations || [];
  const active = items.filter((item: any) => item.status === "active").length;
  const live = data?.liveDelivery === true;
  return <div className="dm-workspace">
    <header className="dm-header"><div><p className="dm-kicker">THE FACTORY / CONVERSATIONS</p><h1>Instagram automation</h1><p className="dm-lead">Build useful conversations around your content. Keep a human in control.</p></div><div className={`dm-mode ${live ? "is-live" : "is-sim"}`}><span />{live ? "Live delivery enabled" : "Simulator · no messages sent"}</div></header>
    <nav className="dm-nav" aria-label="Automation sections">{sections.map(([label, href, Icon]) => <Link key={href} href={href} className={href === "/automation" ? "active" : ""}><Icon size={16}/>{label}</Link>)}</nav>
    <section className="dm-overview"><div><span>Active flows</span><strong>{active}</strong><small>{live ? "Sending mode enabled" : "All sends remain simulated"}</small></div><div><span>Total automations</span><strong>{items.length}</strong><small>Drafts and active flows</small></div><div><span>Contacts</span><strong>{contacts?.total ?? "—"}</strong><small>Across connected channels</small></div><div><span>Connection</span><strong className="dm-connect-label">{live ? "Connected" : "Not live"}</strong><small>{live ? "Meta delivery is enabled" : "Meta credentials / approval required"}</small></div></section>
    <section className="dm-section-heading"><div><h2>Your flows</h2><p>One clear job per automation. Start with a trigger and a useful next step.</p></div><button className="button primary" onClick={() => createFrom()} disabled={!!busy}><Plus size={16}/> New flow</button></section>
    {notice && <p className="dm-alert" role="alert">{notice}</p>}
    <div className="dm-flow-list">{items.length ? items.map((flow: any) => <Link className="dm-flow-row" key={flow.id} href={`/automation/${flow.id}`}><span className="dm-flow-icon"><Workflow size={17}/></span><span className="dm-flow-copy"><strong>{flow.name}</strong><small>{flow.channel} · {flow.triggerType.replaceAll("_", " ")} · {flow.triggered} triggers</small></span><span className={`dm-status dm-status-${flow.status}`}>{flow.status}</span><ArrowRight size={16}/></Link>) : <div className="dm-empty"><MessageSquareText size={20}/><strong>No automations yet</strong><p>Start from a simple template; sends remain in simulator mode until explicitly enabled.</p></div>}</div>
    <section className="dm-template-section"><div><h2>Start with a pattern</h2><p>Small conversation recipes you can customize for your own posts.</p></div><div className="dm-template-grid">{(templates.length ? templates : [{id:"comment-keyword",name:"Comment keyword → private reply",summary:"Reply privately when someone comments the chosen word."},{id:"keyword-dm",name:"DM keyword → helpful reply",summary:"Start a conversation after a keyword in a DM."},{id:"human-handoff",name:"Route a question to a person",summary:"Pause the flow and let a human take over."}]).map((template) => <article className="dm-template" key={template.id}><CircleHelp size={17}/><h3>{template.name}</h3><p>{template.summary || "A simple starting point. Review the words before enabling."}</p><button className="button" disabled={busy === template.id} onClick={() => useTemplate(template.id)}>{busy === template.id ? "Preparing…" : "Use this pattern"}</button></article>)}</div></section>
  </div>;
}

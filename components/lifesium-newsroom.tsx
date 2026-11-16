"use client";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { ExternalLink, Bookmark, Check, Send, X } from "lucide-react";
import { CastFace } from "./gta/cast-face";
import { GlassCard } from "./ui";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
type NewsItem = { id: string; url: string; title: string; headline?: string | null; whyItMatters?: string | null; sourceId: string; score: number; tags: string[]; state: string; publishedAt?: string | null; rawSummary?: string | null };

function XTimeline({ handle }: { handle: string }) {
  useEffect(() => { const load = () => (window as any).twttr?.widgets?.load(); if ((window as any).twttr?.widgets) load(); else { const script = document.createElement("script"); script.src = "https://platform.twitter.com/widgets.js"; script.async = true; script.onload = load; document.body.appendChild(script); } }, [handle]);
  return <div className="lifesium-x-embed"><a className="twitter-timeline" data-theme="dark" data-chrome="noheader nofooter noborders transparent" href={`https://twitter.com/${encodeURIComponent(handle)}`}>Posts by @{handle}</a><a className="text-link" href={`https://x.com/${encodeURIComponent(handle)}`} target="_blank" rel="noreferrer">Open @{handle} on X</a></div>;
}

export default function LifesiumNewsroom() {
  const { data, mutate } = useSWR("/api/lifesium/news", fetcher, { refreshInterval: 600000 });
  const { data: settings } = useSWR("/api/settings", fetcher);
  const [tab, setTab] = useState<"all" | "saved" | "ai">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const rows: NewsItem[] = Array.isArray(data?.items) ? data.items : [];
  const visible = rows.filter((item) => tab === "saved" ? item.state === "saved" : tab === "ai" ? /ai|machine|model|llm|agent/i.test(`${item.title} ${item.rawSummary || ""} ${item.tags}`) : item.state !== "dismissed");
  const handles: string[] = Array.isArray(settings?.xAccounts) ? settings.xAccounts : [];
  async function update(item: NewsItem, state: string) { setBusy(item.id); const response = await fetch("/api/lifesium/news", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: item.id, state }) }); setBusy(null); if (response.ok) await mutate(); }
  async function sendToFactory(item: NewsItem) {
    setBusy(item.id); setMessage("");
    const response = await fetch("/api/ideas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: item.headline || item.title, rawText: `${item.whyItMatters || item.rawSummary || item.title}\n\nSource: ${item.url}`, sourceType: "scraped", sourceRef: item.url, tags: ["lifesium-news", "no-pillar"] }) });
    if (response.ok) { await update(item, "sent_to_factory"); setMessage("Added to Ideas without a pillar. Review it before developing a piece."); } else setMessage("Could not add this source to Ideas.");
    setBusy(null);
  }
  return <div className="lifesium-page newsroom-page"><header className="page-head"><div><p className="eyebrow">LIFE · INTEL</p><h1>Newsroom</h1><p className="muted">Live AI and software signals, filtered for your work.</p></div><button className="button" type="button" onClick={async () => { await fetch("/api/lifesium/news?refresh=1"); await mutate(); }}>Refresh feed</button></header>
    <div className="newsroom-grid"><section className="newsroom-feed"><div className="newsroom-tabs">{(["all", "saved", "ai"] as const).map((name) => <button key={name} className={tab === name ? "selected" : ""} onClick={() => setTab(name)}>{name === "all" ? "All intel" : name === "saved" ? "Saved" : "AI"}</button>)}</div>
      {visible.map((item) => <GlassCard key={item.id} className="life-card newsroom-item"><div className="newsroom-item-head"><CastFace keyName="hacker" size={44}/><div><p className="eyebrow">{item.sourceId.replace(/^news-/, "")} · {item.score}/10</p><h2>{item.headline || item.title}</h2></div></div>{item.whyItMatters && <p>{item.whyItMatters}</p>}<small>{item.publishedAt ? new Date(item.publishedAt).toLocaleString() : "Recently found"}{item.tags?.length ? ` · ${item.tags.join(", ")}` : ""}</small><div className="newsroom-actions"><a className="button" href={item.url} target="_blank" rel="noreferrer">Read source <ExternalLink size={14}/></a><button className="button" disabled={busy === item.id} onClick={() => void update(item, item.state === "saved" ? "read" : "saved")}><Bookmark size={14}/>{item.state === "saved" ? "Unsave" : "Save"}</button><button className="button" disabled={busy === item.id || item.state === "sent_to_factory"} onClick={() => void sendToFactory(item)}><Send size={14}/>{item.state === "sent_to_factory" ? "Sent to Ideas" : "Send to Factory"}</button><button className="icon-button" aria-label="Dismiss story" disabled={busy === item.id} onClick={() => void update(item, "dismissed")}><X size={16}/></button></div></GlassCard>)}
      {!visible.length && <GlassCard className="life-card"><div className="newsroom-empty"><Check/><h2>{tab === "saved" ? "Nothing saved yet" : "No matching stories"}</h2><p>New items appear when the feeds update. Try the AI filter or check back after the next refresh.</p></div></GlassCard>}
      <p role="status" className="muted">{message}</p>
    </section><aside className="newsroom-x"><div className="section-head"><div><p className="eyebrow">FOLLOWING</p><h2>X timelines</h2></div></div>{handles.length ? handles.map((handle) => <div className="newsroom-x-account" key={handle}><h3>@{handle}</h3><XTimeline handle={handle}/></div>) : <GlassCard className="life-card"><p>No X timelines configured.</p><a className="text-link" href="/settings">Add handles in Settings</a></GlassCard>}</aside></div>
  </div>;
}

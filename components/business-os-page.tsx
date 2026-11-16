"use client";
import useSWR from "swr";
import Link from "next/link";
import { FactoryShell } from "./factory-shell";
import { GlassCard, Skeleton } from "./ui";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const labels: Record<string, string> = { clients: "Clients", tasks: "Tâches", projects: "Projets", alerts: "Alertes", agenda: "Agenda" };

export function BusinessOsPage({ entity }: { entity: "clients" | "tasks" | "projects" | "alerts" | "agenda" }) {
  const { data, mutate } = useSWR(`/api/business?entity=${entity}`, fetcher);
  const [value, setValue] = React.useState("");
  if (!data) return <FactoryShell><Skeleton /></FactoryShell>;
  const rows = Array.isArray(data) ? data : [];
  async function create() {
    if (!value.trim()) return;
    const body = entity === "clients" ? { entity: "client", name: value } : entity === "projects" ? { entity: "project", name: value } : entity === "tasks" ? { entity: "task", title: value } : { entity: "event", title: value, start: new Date().toISOString() };
    await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setValue(""); mutate();
  }
  return <FactoryShell><div className="page-head"><div><p className="eyebrow">BUSINESS OS</p><h1>{labels[entity]}</h1><p className="muted">Your operating system for clients, work and cash.</p></div></div>
    {entity !== "alerts" && <div className="business-create"><input value={value} onChange={(e) => setValue(e.target.value)} placeholder={`Add ${entity === "tasks" ? "a task" : entity === "agenda" ? "an event" : `a ${entity.slice(0, -1)}`}`} onKeyDown={(e) => e.key === "Enter" && create()} /><button className="button primary" onClick={create}>Add</button></div>}
    <div className="business-list">{rows.length ? rows.map((row: any) => <GlassCard key={row.id}><div className="business-row"><div><strong>{row.name || row.title || row.titre}</strong><small>{row.status || row.statut || row.severity || row.gravite || (row.start && new Date(row.start).toLocaleString("en-US"))}</small></div>{entity === "tasks" && row.status !== "fait" && <button className="button button-sm" onClick={async () => { await fetch(`/api/business/tasks/${row.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "fait" }) }); mutate(); }}>Mark done</button>} {entity === "alerts" && <button className="button button-sm" onClick={async () => { await fetch(`/api/business/alerts/${row.id}`, { method: "PATCH" }); mutate(); }}>Resolve</button>} {entity === "clients" && <Link className="text-link" href={`/clients/${row.id}`}>Open →</Link>}</div></GlassCard>) : <GlassCard><p className="muted">Nothing here yet.</p></GlassCard>}</div>
  </FactoryShell>;
}

import React from "react";

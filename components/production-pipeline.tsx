"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { useEffect, useMemo, useState } from "react";
import { List, Kanban, Search } from "lucide-react";
import { toast } from "sonner";
import { Breadcrumbs } from "./breadcrumbs";
import { EmptyState, Skeleton } from "./ui";

const fetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the production pipeline");
  return response.json();
};
const platforms = ["instagram", "youtube", "x", "linkedin", "tiktok"];
const statuses = [
  "idea",
  "writing",
  "scripted",
  "script_approved",
  "ready_to_shoot",
  "shot",
  "ready_to_edit",
  "editing",
  "ready_to_post",
];
const labels: Record<string, string> = {
  idea: "Idea",
  writing: "Writing",
  scripted: "Scripted",
  script_approved: "Script approved",
  ready_to_shoot: "Ready to shoot",
  shot: "Shot",
  ready_to_edit: "Ready to edit",
  editing: "Editing",
  ready_to_post: "Ready to post",
};

export default function ProductionPipeline() {
  const params = useSearchParams();
  const router = useRouter();
  const platform = params.get("platform") || "";
  const status = params.get("status") || "";
  const [query, setQuery] = useState(params.get("q") || "");
  const view = params.get("view") === "kanban" ? "kanban" : "list";
  const url = `/api/production?${platform ? `platform=${encodeURIComponent(platform)}&` : ""}${status ? `status=${encodeURIComponent(status)}&` : ""}${query ? `q=${encodeURIComponent(query)}` : ""}`;
  const { data, isLoading, mutate } = useSWR(url, fetcher, {
    refreshInterval: 30000,
  });
  const pieces = data?.pieces || [];
  const counts = useMemo(
    () =>
      Object.fromEntries(
        statuses.map((s) => [
          s,
          pieces.filter((p: any) => p.status === s).length,
        ]),
      ),
    [pieces],
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      const current = params.get("q") || "";
      if (query !== current) setFilter("q", query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);
  if (isLoading || !data) return <Skeleton />;
  async function updateStatus(id: string, next: string) {
    const previous = data;
    mutate(
      {
        ...data,
        pieces: pieces.map((piece: any) =>
          piece.id === id ? { ...piece, status: next } : piece,
        ),
      },
      false,
    );
    const response = await fetch(`/api/pieces/${id}/transition`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: next, createdBy: "human" }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      mutate(previous, false);
      toast.error(body.error || "Could not update status");
      return;
    }
    toast.success("Status updated");
    mutate();
  }
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`/production/pipeline?${next.toString()}`, {
      scroll: false,
    });
  }
  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Production", href: "/production" },
          { label: "Pipeline" },
        ]}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">PRODUCTION PIPELINE</p>
          <h1>Content pipe</h1>
          <p className="muted">
            Every piece moves from idea to publication here. Filters and view
            are saved in the URL.
          </p>
        </div>
        <div className="view-toggle">
          <button
            className={`button ${view === "list" ? "primary" : ""}`}
            onClick={() => setFilter("view", "list")}
          >
            <List size={15} />
            List
          </button>
          <button
            className={`button ${view === "kanban" ? "primary" : ""}`}
            onClick={() => setFilter("view", "kanban")}
          >
            <Kanban size={15} />
            Kanban
          </button>
        </div>
      </div>
      <div className="filter-bar pipeline-filters">
        <button
          className={`filter-tab ${!platform ? "active" : ""}`}
          onClick={() => setFilter("platform", "")}
        >
          All
        </button>
        {platforms.map((p) => (
          <button
            className={`filter-tab ${platform === p ? "active" : ""}`}
            key={p}
            onClick={() => setFilter("platform", p)}
          >
            {p}
          </button>
        ))}
        <select
          value={status}
          onChange={(e) => setFilter("status", e.target.value)}
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {labels[s]}
            </option>
          ))}
        </select>
        <label className="pipeline-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search content…"
          />
        </label>
      </div>
      <div className="kpis production-kpis">
        {[
          "idea",
          "writing",
          "scripted",
          "ready_to_shoot",
          "editing",
          "ready_to_post",
        ].map((s) => (
          <Link
            href={`/production/pipeline?status=${s}${platform ? `&platform=${platform}` : ""}`}
            className="tremor-metric"
            key={s}
          >
            <small className="muted">{labels[s]}</small>
            <strong>{counts[s] || 0}</strong>
            <span className="muted">Open filtered view →</span>
          </Link>
        ))}
      </div>
      {!pieces.length ? (
        <EmptyState title="No content matches these filters" />
      ) : view === "list" ? (
        <div className="table-wrap glass-card">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Platform</th>
                <th>Format</th>
                <th>Status</th>
                <th>Script</th>
                <th>Planned</th>
              </tr>
            </thead>
            <tbody>
              {pieces.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/content/${p.id}`}>
                      <strong>{p.title || "Untitled content"}</strong>
                    </Link>
                  </td>
                  <td>{(p.platform || []).join(" · ")}</td>
                  <td>{p.format}</td>
                  <td>
                    <select
                      value={p.status}
                      onChange={(e) => updateStatus(p.id, e.target.value)}
                    >
                      {statuses.map((s) => (
                        <option key={s} value={s}>
                          {labels[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {p.scripts?.length
                      ? `${p.scripts[0]?.wordCount || 0} words`
                      : "No script"}
                  </td>
                  <td>
                    {p.plannedPublishAt
                      ? new Date(p.plannedPublishAt).toLocaleDateString("en-GB")
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="production-board">
          {statuses.map((s) => (
            <section className="platform-column" key={s}>
              <div className="column-title">
                <span>{labels[s]}</span>
                <b>{counts[s] || 0}</b>
              </div>
              {pieces
                .filter((p: any) => p.status === s)
                .map((p: any) => (
                  <Link
                    className="platform-piece"
                    href={`/content/${p.id}`}
                    key={p.id}
                  >
                    <strong>{p.title || "Untitled content"}</strong>
                    <small>
                      {(p.platform || []).join(" · ")} · {p.format}
                    </small>
                    <button
                      className="button button-sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        updateStatus(
                          p.id,
                          statuses[
                            Math.min(
                              statuses.indexOf(s) + 1,
                              statuses.length - 1,
                            )
                          ],
                        );
                      }}
                    >
                      Move →
                    </button>
                  </Link>
                ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

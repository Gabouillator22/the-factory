"use client";
import ViewportBackdrop from "./viewport-backdrop";
import useSWR from "swr";
import { useState } from "react";
import { GlassCard, Skeleton } from "./ui";
import CockpitVisuals from "./cockpit-visuals";
import Link from "next/link";
import { toast } from "sonner";
const fetcher = (u: string) => fetch(u).then((r) => r.json());
function MetricCard({
  label,
  value,
  index,
}: {
  label: string;
  value: any;
  index: number;
}) {
  return (
    <article className={`glass tremor-metric metric-${index}`}>
      <span className="label">{label}</span>
      <strong className="mt-2 block text-2xl">{value}</strong>
      <small className="muted">Supabase DB · live</small>
    </article>
  );
}
export default function Dashboard() {
  const { data: stats, mutate: refreshStats } = useSWR("/api/db", fetcher);
  const { data: ideas, mutate: refreshIdeas } = useSWR("/api/ideas", fetcher);
  const { data: pieces, mutate: refreshPieces } = useSWR(
    "/api/pieces",
    fetcher,
  );
  const [raw, setRaw] = useState("");
  const [open, setOpen] = useState(false);
  if (!stats || !ideas || !pieces)
    return (
      <>
        <div className="page-head">
          <div>
            <p className="eyebrow">COCKPIT</p>
            <h1>Loading…</h1>
          </div>
        </div>
        <div className="kpis">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} />
          ))}
        </div>
      </>
    );
  const posted = pieces.items.filter((p: any) => p.status === "posted").length;
  const captured = ideas.items.filter((i: any) => i.score === null).length;
  const platforms = ["instagram", "youtube", "linkedin", "x"];
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            COCKPIT ·{" "}
            {new Date().toLocaleDateString("en-US", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1>The system in motion.</h1>
          <p className="muted">
            A clear view of what deserves your attention today.
          </p>
        </div>
        <button className="button primary" onClick={() => setOpen(true)}>
          ＋ Quick capture
        </button>
      </div>
      <div className="kpis">
        {[
          ["CONTENT", stats.pieces],
          ["PUBLISHED", posted],
          ["UNSCORED PILLARS", captured],
          ["HOOKS AVAILABLE", stats.hooks],
        ].map(([l, v], index) => (
          <MetricCard
            key={String(l)}
            label={String(l)}
            value={v}
            index={index}
          />
        ))}
      </div>
      <div className="dashboard-grid">
        <GlassCard>
          <div className="section-head">
            <div>
              <p className="eyebrow">BREAKDOWN</p>
              <h2>Content by platform</h2>
            </div>
            <span className="muted">{stats.pieces} total</span>
          </div>
          <div className="platform-bars">
            {platforms.map((p) => {
              const n = pieces.items.filter((x: any) =>
                x.platform?.includes(p),
              ).length;
              return (
                <div className="bar-row" key={p}>
                  <span className={`platform-dot ${p}`} />
                  <span>{p}</span>
                  <div className="bar">
                    <i
                      className={p}
                      style={{
                        width: `${Math.max(4, Math.round((n / Math.max(1, stats.pieces)) * 100))}%`,
                      }}
                    />
                  </div>
                  <b>{n}</b>
                </div>
              );
            })}
          </div>
        </GlassCard>
        <GlassCard>
          <div className="section-head">
            <div>
              <p className="eyebrow">INBOX</p>
              <h2>Latest captured pillars</h2>
            </div>
            <Link href="/pillars" className="text-link">
              View all →
            </Link>
          </div>
          {ideas.items.slice(0, 5).map((i: any) => (
            <div className="item" key={i.id}>
              <div className="item-body">
                <strong>{i.title}</strong>
                <small>{i.rawText || "No details"}</small>
              </div>
              <span className={`status ${i.status}`}>{i.status}</span>
            </div>
          ))}
        </GlassCard>
      </div>
      {open && (
        <ViewportBackdrop className="modal-backdrop">
          <div className="glass modal">
            <div className="section-head">
              <h2>Quick capture</h2>
              <button className="icon-button" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <textarea
              autoFocus
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="A raw idea, angle or sentence…"
            />
            <button
              className="button primary"
              onClick={async () => {
                if (!raw.trim()) return;
                const response = await fetch("/api/ideas", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ rawText: raw }),
                });
                if (!response.ok) {
                  toast.error("Could not capture pillar");
                  return;
                }
                setRaw("");
                setOpen(false);
                await Promise.all([
                  refreshIdeas(),
                  refreshStats(),
                  refreshPieces(),
                ]);
                toast.success("Pillar captured");
              }}
            >
              Capture pillar
            </button>
          </div>
        </ViewportBackdrop>
      )}
    </>
  );
}


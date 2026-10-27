"use client";
import useSWR from "swr";
import { FactoryShell } from "../../components/factory-shell";
import { Breadcrumbs } from "../../components/ui/breadcrumbs";
import { GlassCard, Skeleton } from "../../components/ui";
import CockpitVisuals from "../../components/cockpit-visuals";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
const fetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load Today");
  return response.json();
};
export default function Page() {
  const { data, mutate } = useSWR("/api/today", fetcher);
  const [generating, setGenerating] = useState(false);
  if (!data)
    return (
      <FactoryShell>
        <Skeleton />
      </FactoryShell>
    );
  const stale =
    data.brief &&
    Date.now() - new Date(data.brief.generatedAt).getTime() > 86400000;
  return (
    <FactoryShell>
      <Breadcrumbs
        items={[{ label: "Cockpit", href: "/" }, { label: "Today" }]}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">DAILY OPERATIONS</p>
          <h1>Today</h1>
        </div>
        <button
          className="button primary"
          onClick={async () => {
            setGenerating(true);
            try {
              const response = await fetch("/api/today/brief", {
                method: "POST",
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              await mutate();
              toast.success("Morning brief generated");
            } catch (error) {
              toast.error(
                error instanceof Error
                  ? error.message
                  : "Brief generation failed",
              );
            } finally {
              setGenerating(false);
            }
          }}
          disabled={generating}
        >
          {generating
            ? "Generating…"
            : data.brief
              ? "Refresh brief"
              : "Generate brief"}
        </button>
      </div>
      <section className="attention-grid" aria-label="Today's priorities">
        <Link
          href="/production/pipeline?status=idea"
          className="attention-card blue"
        >
          <span>Needs a script</span>
          <strong>{data.attention?.needsScript || 0}</strong>
          <small>Open content ideas →</small>
        </Link>
        <Link href="/production/shoot" className="attention-card green">
          <span>Ready to shoot</span>
          <strong>{data.attention?.readyToShoot || 0}</strong>
          <small>Start a shoot session →</small>
        </Link>
        <Link
          href="/production/pipeline?status=in_review"
          className="attention-card amber"
        >
          <span>Needs review</span>
          <strong>{data.attention?.needsReview || 0}</strong>
          <small>Review content →</small>
        </Link>
      </section>
      <CockpitVisuals title="Today’s operating signals" />
      <GlassCard>
        <div className="section-head">
          <div>
            <p className="eyebrow">MORNING BRIEF</p>
            <h2>Morning brief</h2>
          </div>
          {stale && <span className="status danger">Outdated</span>}
        </div>
        {data.brief ? (
          <>
            <p className="brief-body">{data.brief.body}</p>
            <ul>
              {(data.brief.nextActions || []).map((action: string) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
            <small className="muted">
              Generated{" "}
              {new Date(data.brief.generatedAt).toLocaleString("en-US")}
            </small>
          </>
        ) : (
          <p className="muted">No brief generated yet.</p>
        )}
      </GlassCard>
      <GlassCard>
        <p className="eyebrow">RECYCLE QUEUE</p>
        <h2>Suggested recycling</h2>
        {data.recycle.length ? (
          data.recycle.map((item: any) => (
            <div className="learning-row" key={item.id}>
              <strong>{item.piece.title || "Untitled"}</strong>
              <span>
                {item.piece.views || 0} views · {item.status}
              </span>
            </div>
          ))
        ) : (
          <p className="muted">No winners queued yet.</p>
        )}
      </GlassCard>
    </FactoryShell>
  );
}

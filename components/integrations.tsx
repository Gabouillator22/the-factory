"use client";
import useSWR from "swr";
import { GlassCard } from "./ui";
import { useState } from "react";
import { toast } from "sonner";
const fetcher = (u: string) => fetch(u).then((r) => r.json());
export default function Integrations() {
  const { data, mutate } = useSWR("/api/integrations/instagram/sync", fetcher, {
    shouldRetryOnError: false,
  });
  const [syncing, setSyncing] = useState(false);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">INTEGRATIONS</p>
          <h1>Instagram</h1>
          <p className="muted">
            Business Login for Instagram · analytics for the connected account.
          </p>
        </div>
        <a
          className="button primary"
          href="/api/integrations/instagram/connect"
        >
          Connect Instagram
        </a>
      </div>
      <GlassCard>
        <div className="section-head">
          <div>
            <p className="eyebrow">ACCOUNT</p>
            <h2>
              {data?.error
                ? "Not connected"
                : data?.metrics?.username || "Not synced"}
            </h2>
          </div>
          <button
            className="button"
            disabled={syncing}
            onClick={async () => {
              setSyncing(true);
              try {
                await mutate();
                toast.success("Instagram synced");
              } catch {
                toast.error("Instagram sync failed");
              } finally {
                setSyncing(false);
              }
            }}
          >
            {syncing ? "Syncing…" : "Sync now"}
          </button>
        </div>
        {data?.error ? (
          <p className="muted">
            {data.error} — configure META_APP_ID, META_APP_SECRET and
            META_IG_REDIRECT_URI in .env.local.
          </p>
        ) : (
          <div className="kpis">
            <div>
              <span className="eyebrow">FOLLOWERS</span>
              <h2>{data?.metrics?.followers_count ?? "—"}</h2>
            </div>
            <div>
              <span className="eyebrow">REACH</span>
              <h2>{data?.metrics?.reach ?? "—"}</h2>
            </div>
            <div>
              <span className="eyebrow">PROFILE VIEWS</span>
              <h2>{data?.metrics?.profile_views ?? "—"}</h2>
            </div>
          </div>
        )}
      </GlassCard>
    </>
  );
}

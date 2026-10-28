"use client";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function ProductionKpiBar({
  platform,
  format,
  weekId,
}: {
  platform: string;
  format: string;
  weekId: string;
}) {
  const params = new URLSearchParams();
  if (platform) params.set("platform", platform);
  if (format) params.set("format", format);
  if (weekId) params.set("weekId", weekId);
  const { data, isLoading } = useSWR(`/api/production/kpi?${params.toString()}`, fetcher, { refreshInterval: 60000 });

  if (!platform || !format) {
    return (
      <div className="kpi-bar kpi-bar-empty">
        <p className="muted">Pick a platform and a content type above to see this week's production goal.</p>
      </div>
    );
  }
  if (isLoading || !data) return <div className="kpi-bar kpi-bar-empty"><p className="muted">Loading goals…</p></div>;
  if (data.error) return <div className="kpi-bar kpi-bar-empty"><p className="muted">{data.error}</p></div>;

  return (
    <div className="kpi-bar">
      <div className="kpi-bar-head">
        <span className="eyebrow">{data.week?.label || "This week"}</span>
        {!data.buckets?.some((b: any) => b.target > 0) && <span className="kpi-bar-no-target">No goal set yet for this platform + content type — set one in Settings → Production goals</span>}
      </div>
      <div className="kpi-bar-tiles">
        {(data.buckets || []).map((bucket: any) => (
          <div key={bucket.key} className="kpi-tile" style={{ "--kpi-color": bucket.color } as React.CSSProperties}>
            <strong>{bucket.count}/{bucket.target}</strong>
            <span>{bucket.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

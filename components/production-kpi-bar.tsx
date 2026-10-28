"use client";
import { useState } from "react";
import useSWR from "swr";
import { useFormats } from "../lib/use-formats";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Always shows. No platform / content type selected means all of them: targets are summed over every
// active format and every piece counts. `breakdown` lists where the gap is, format by format.
export default function ProductionKpiBar({ platform = "", format = "", weekId = "", showBreakdown = false }: { platform?: string; format?: string; weekId?: string; showBreakdown?: boolean }) {
  const params = new URLSearchParams();
  if (platform) params.set("platform", platform);
  if (format) params.set("format", format);
  if (weekId) params.set("weekId", weekId);
  const { data, isLoading } = useSWR(`/api/production/kpi?${params.toString()}`, fetcher, { refreshInterval: 60000 });
  const { labelOf } = useFormats();
  const [open, setOpen] = useState(showBreakdown);

  if (isLoading || !data) return <div className="kpi-bar kpi-bar-empty"><p className="muted">Loading goals…</p></div>;
  if (data.error) return <div className="kpi-bar kpi-bar-empty"><p className="muted">{data.error}</p></div>;

  const buckets: any[] = data.buckets || [];
  const rows: any[] = data.breakdown || [];
  const target: number = buckets[0]?.target || 0;
  const planned = buckets.reduce((sum, b) => sum + b.count, 0);
  const backlogTotal = buckets.reduce((sum, b) => sum + (b.backlog || 0), 0);
  const missing = Math.max(0, target - planned);
  const pct = target ? Math.min(100, Math.round((planned / target) * 100)) : 0;
  const state = !target ? "none" : planned >= target ? "done" : pct >= 50 ? "mid" : "low";
  const scope = [platform ? cap(platform) : "All platforms", format ? labelOf(platform, format) : "all content types"].join(" · ");

  return (
    <div className="kpi-bar">
      <div className="kpi-bar-head">
        <div className="kpi-bar-title">
          <span className="eyebrow">WEEK {data.week?.label || ""} · {scope}</span>
          {target ? (
            <strong>{planned}<small> / {target} planned for this week</small></strong>
          ) : (
            <span className="kpi-bar-no-target">No goal set here yet. Set one in Settings → Production goals.</span>
          )}
        </div>
        {target > 0 && (
          <div className={`kpi-bar-summary ${state}`}>
            <span>{missing > 0 ? `${missing} to plan` : "Goal covered"}</span>
            <i><b style={{ width: `${pct}%` }} /></i>
          </div>
        )}
      </div>
      <div className="kpi-bar-tiles">
        {buckets.map((bucket) => {
          const tilePct = bucket.target ? Math.min(100, Math.round((bucket.count / bucket.target) * 100)) : 0;
          return (
            <div key={bucket.key} className="kpi-tile" style={{ "--kpi-color": bucket.color } as React.CSSProperties}>
              <span className="kpi-tile-label"><i />{bucket.label}</span>
              <div className="kpi-tile-num"><strong>{bucket.count}</strong>{bucket.target > 0 && <small>/ {bucket.target}</small>}</div>
              <div className="kpi-tile-bar"><b style={{ width: `${tilePct}%` }} /></div>
              <span className="kpi-tile-foot">{bucket.backlog ? `+${bucket.backlog} not planned yet` : "none in backlog"}</span>
            </div>
          );
        })}
      </div>
      {rows.length > 1 && (
        <div className="kpi-breakdown">
          <button type="button" className="kpi-breakdown-toggle" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"} by platform and content type ({rows.length})</button>
          {open && (
            <table>
              <thead><tr><th>Platform</th><th>Content type</th><th>Planned</th><th>Goal</th><th>Missing</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const miss = Math.max(0, r.target - r.planned);
                  const p = r.target ? Math.min(100, Math.round((r.planned / r.target) * 100)) : 0;
                  return (
                    <tr key={`${r.platform}-${r.format}`} className={r.target && miss === 0 ? "done" : ""}>
                      <td>{cap(r.platform)}</td><td>{r.label}</td><td>{r.planned}</td><td>{r.target || "—"}</td>
                      <td className={miss > 0 ? "behind" : ""}>{r.target ? miss : "—"}</td>
                      <td><i className="kpi-mini"><b style={{ width: `${p}%` }} /></i></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
      {backlogTotal > 0 && <p className="kpi-bar-note">Counts are pieces planned into this week (set a production date on a piece to plan it). “Not planned yet” are pieces in the pipeline that are not in any week.</p>}
    </div>
  );
}

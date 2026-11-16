"use client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { useFormats } from "../lib/use-formats";
import { Select } from "./ui/select";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const tooltipStyle = { background: "var(--ui-color-10141c)", border: "1px solid var(--ui-color-313744)", borderRadius: 10 };


function monthKey(date: string) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

export default function ProductionGoalTrend() {
  const fm = useFormats();
  const [platform, setPlatform] = useState("");
  const [format, setFormat] = useState("");
  const [unit, setUnit] = useState<"week" | "month">("week");
  const trendWeeks = unit === "week" ? 8 : 24;
  const { data } = useSWR(`/api/production/kpi?platform=${platform}&format=${format}&trendWeeks=${trendWeeks}`, fetcher, { refreshInterval: 120000 });
  const series: any[] = data?.series || [];

  const rows = useMemo(() => {
    if (unit === "week") {
      return series.map((s) => ({ name: s.week.label, target: s.target, assigned: s.assigned, posted: s.posted }));
    }
    const byMonth: Record<string, { target: number; assigned: number; posted: number }> = {};
    for (const s of series) {
      const key = monthKey(s.week.start);
      byMonth[key] = byMonth[key] || { target: 0, assigned: 0, posted: 0 };
      byMonth[key].target += s.target;
      byMonth[key].assigned += s.assigned;
      byMonth[key].posted += s.posted;
    }
    return Object.entries(byMonth).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, v]) => ({ name: monthLabel(key), ...v }));
  }, [series, unit]);

  const current = series[series.length - 1];
  const missing = current ? Math.max(0, current.target - current.assigned) : 0;

  return (
    <section className="glass production-goal-trend">
      <div className="section-head">
        <div>
          <p className="eyebrow">GOAL VS ACTUAL</p>
          <h2>Production trend</h2>
        </div>
        <div className="goal-trend-controls">
          <Select aria-label="Platform" value={platform} onChange={(event) => { setPlatform(event.target.value); setFormat(""); }}>
            <option value="">All platforms</option>
            {Object.keys(fm.map).map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
          </Select>
          <Select aria-label="Content type" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="">All content types</option>
            {fm.options(platform).map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </Select>
          <div className="goal-trend-unit-toggle">
            <button type="button" className={unit === "week" ? "active" : ""} onClick={() => setUnit("week")}>Week</button>
            <button type="button" className={unit === "month" ? "active" : ""} onClick={() => setUnit("month")}>Month</button>
          </div>
        </div>
      </div>
      <div className={`goal-trend-missing ${missing > 0 ? "behind" : "on-track"}`}>
        <strong>{missing}</strong>
        <span>{missing > 0 ? "pieces missing this week to hit your goal" : "on track — goal covered this week"}</span>
      </div>
      {rows.some((r) => r.target > 0 || r.assigned > 0) ? (
        <div className="goal-trend-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: "var(--ui-color-a1a8b6)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "var(--ui-color-777f90)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11, color: "var(--ui-color-a1a8b6)" }} />
              <Bar dataKey="target" name="Goal" fill="var(--ui-color-5b5f6b)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="assigned" name="In pipeline" fill="var(--ui-color-d97a3c)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="posted" name="Posted" fill="var(--ui-color-55a36b)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="competitor-chart-empty">No goal set here yet. Set targets in Settings → Production goals.</div>
      )}
    </section>
  );
}


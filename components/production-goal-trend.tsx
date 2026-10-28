"use client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const tooltipStyle = { background: "#10141c", border: "1px solid #313744", borderRadius: 10 };

const piecePlatformFormat: Record<string, string[]> = {
  instagram: ["caviar", "yapping", "broll_tofu", "carousel_designed", "short"],
  youtube: ["youtube_long", "short"],
  x: ["tweet", "x_thread"],
  linkedin: ["linkedin_post", "carousel_thread"],
  tiktok: ["short", "yapping", "caviar"],
  email: ["newsletter"],
};
const formatLabels: Record<string, string> = {
  short: "Reel / short", carousel_designed: "Designed carousel", carousel_thread: "Thread carousel",
  tweet: "Single post", x_thread: "Thread", youtube_long: "Long-form", linkedin_post: "LinkedIn post",
  newsletter: "Newsletter", caviar: "Caviar", yapping: "Talking-head", broll_tofu: "B-roll",
};

function monthKey(date: string) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

export default function ProductionGoalTrend() {
  const [platform, setPlatform] = useState("instagram");
  const [format, setFormat] = useState("short");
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
    <section className="glass-card production-goal-trend">
      <div className="section-head">
        <div>
          <p className="eyebrow">GOAL VS ACTUAL</p>
          <h2>Production trend</h2>
        </div>
        <div className="goal-trend-controls">
          <select value={platform} onChange={(event) => { const p = event.target.value; setPlatform(p); setFormat(piecePlatformFormat[p][0]); }}>
            {Object.keys(piecePlatformFormat).map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            {(piecePlatformFormat[platform] || []).map((f) => <option key={f} value={f}>{formatLabels[f] || f}</option>)}
          </select>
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
              <XAxis dataKey="name" tick={{ fill: "#a1a8b6", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "#777f90", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11, color: "#a1a8b6" }} />
              <Bar dataKey="target" name="Goal" fill="#5B5F6B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="assigned" name="In pipeline" fill="#D97A3C" radius={[4, 4, 0, 0]} />
              <Bar dataKey="posted" name="Posted" fill="#55A36B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="competitor-chart-empty">No goal set for this platform + content type yet.</div>
      )}
    </section>
  );
}

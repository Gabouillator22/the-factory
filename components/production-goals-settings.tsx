"use client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { GlassCard } from "./ui";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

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

function buildMap(rows: any[]) {
  const map: Record<string, Record<string, number>> = {};
  for (const row of rows) {
    map[row.platform] = map[row.platform] || {};
    map[row.platform][row.format] = row.weeklyTarget;
  }
  return map;
}

export default function ProductionGoalsSettings() {
  const [weekId, setWeekId] = useState("");
  const { data: weeksData } = useSWR("/api/production/weeks?before=2&after=10", fetcher);
  const { data, mutate } = useSWR(`/api/settings/production-goals${weekId ? `?weekId=${weekId}` : ""}`, fetcher);
  const weeks: any[] = weeksData?.weeks || [];
  const templateMap = useMemo(() => buildMap(data?.template || []), [data]);
  const overrideMap = useMemo(() => buildMap(data?.overrides || []), [data]);

  async function save(platform: string, format: string, value: string) {
    const weeklyTarget = Number(value);
    if (!Number.isFinite(weeklyTarget) || weeklyTarget < 0) return;
    try {
      const response = await fetch("/api/settings/production-goals", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ platform, format, weeklyTarget, weekId: weekId || undefined }),
      });
      if (!response.ok) throw new Error();
      mutate();
    } catch {
      toast.error("Could not save this target");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">PRODUCTION</p>
          <h1>Production goals</h1>
          <p className="muted">
            Set a recurring weekly target per platform and content type. This is the template every week
            uses by default — pick a specific week below to override it (vacation, a push week, etc.).
          </p>
        </div>
      </div>
      <GlassCard>
        <div className="section-head">
          <div>
            <p className="eyebrow">EDITING</p>
            <h2>{weekId ? (weeks.find((w) => w.id === weekId)?.weekLabel || "Selected week") : "Default template (every week)"}</h2>
          </div>
          <select className="goals-week-select" value={weekId} onChange={(event) => setWeekId(event.target.value)}>
            <option value="">Default template</option>
            {weeks.map((w) => <option value={w.id} key={w.id}>{w.weekLabel} — override</option>)}
          </select>
        </div>
        {weekId && <p className="muted" style={{ marginBottom: 12 }}>Leave a cell matching the greyed placeholder to keep using the template for that platform + format this week.</p>}
        <div className="goals-grid-wrap">
          <table className="goals-grid">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Content type</th>
                <th>Weekly target</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(piecePlatformFormat).map(([platform, formatList]) =>
                formatList.map((format, i) => {
                  const templateValue = templateMap[platform]?.[format];
                  const overrideValue = weekId ? overrideMap[platform]?.[format] : undefined;
                  const effective = overrideValue ?? templateValue ?? "";
                  return (
                    <tr key={`${platform}-${format}-${weekId}`}>
                      {i === 0 && <td rowSpan={formatList.length} className="goals-platform-cell">{platform}</td>}
                      <td>{formatLabels[format] || format}</td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          defaultValue={effective}
                          placeholder={weekId ? String(templateValue ?? 0) : "0"}
                          onBlur={(event) => save(platform, format, event.target.value)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </>
  );
}

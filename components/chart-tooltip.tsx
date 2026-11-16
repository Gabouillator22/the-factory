"use client";
export function ChartTooltip({ active, label, payload }: { active?: boolean; label?: string; payload?: { name?: string; value?: number; color?: string }[] }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><div className="chart-tooltip-label">{label}</div>{payload.map((item, index) => <div className="chart-tooltip-row" key={`${item.name}-${index}`}><span><i style={{ background: item.color || "var(--accent)" }} />{item.name}</span><strong>{item.value}</strong></div>)}</div>;
}

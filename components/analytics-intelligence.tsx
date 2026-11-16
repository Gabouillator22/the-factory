'use client';
import useSWR from 'swr';
import { GlassCard, Skeleton } from './ui';
const fetcher = (url: string) => fetch(url).then((response) => response.json());
function MiniChart({ data, label }: { data: any[]; label: string }) {
  const values = data.map((item) => Number(item.value ?? item.count ?? 0));
  const max = Math.max(1, ...values);
  return <div className="chart-frame mt-4 grid gap-2 p-3"><span className="label">{label}</span>{data.slice(0, 8).map((item, index) => <div className="flex items-center gap-3 text-xs" key={item.label ?? item.week ?? index}><span className="w-24 truncate text-white/55">{item.label ?? item.week}</span><span className="h-2 flex-1 rounded-full bg-white/[.06]"><i className="block h-full rounded-full bg-accent" style={{width: `${Math.max(4, (values[index] / max) * 100)}%`}} /></span><b className="mono w-10 text-right">{values[index]}</b></div>)}</div>;
}
export default function AnalyticsIntelligence() {
  const { data } = useSWR('/api/analytics/intelligence', fetcher);
  if (!data) return <Skeleton />;
  return <div className="chart-grid-3"><GlassCard><p className="eyebrow">BENCHMARK</p><h2>Competitors vs you</h2>{data.instagram ? <p className="muted">Your Instagram channel is connected. Competitor average: {data.competitorAverageViews.toLocaleString()} views.</p> : <p className="muted">Connect Instagram in Settings to see your positioning.</p>}</GlassCard><GlassCard><p className="eyebrow">UNDERUSED ANGLES</p><h2>Idea bank balance</h2><MiniChart data={data.angles} label="Angles" /></GlassCard><GlassCard><p className="eyebrow">HOOK DATABASE</p><h2>Hooks created over time</h2><MiniChart data={data.hooks} label="Weekly hooks" /></GlassCard></div>;
}

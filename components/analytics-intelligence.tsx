'use client';
import useSWR from 'swr';
import { BarChart, LineChart } from '@tremor/react';
import { GlassCard, Skeleton } from './ui';
const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function AnalyticsIntelligence() {
  const { data } = useSWR('/api/analytics/intelligence', fetcher);
  if (!data) return <Skeleton />;
  return <div className="chart-grid-3"><GlassCard><p className="eyebrow">BENCHMARK</p><h2>Competitors vs you</h2>{data.instagram ? <p className="muted">Your Instagram channel is connected. Competitor average: {data.competitorAverageViews.toLocaleString()} views.</p> : <p className="muted">Connect Instagram in Settings to see your positioning.</p>}</GlassCard><GlassCard><p className="eyebrow">UNDERUSED ANGLES</p><h2>Idea bank balance</h2><BarChart className="chart" data={data.angles} index="label" categories={['value']} colors={['gray']} showLegend={false} /></GlassCard><GlassCard><p className="eyebrow">HOOK DATABASE</p><h2>Hooks created over time</h2><LineChart className="chart" data={data.hooks} index="week" categories={['count']} colors={['pink']} showLegend={false} /></GlassCard></div>;
}

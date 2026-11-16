'use client';

import useSWR from 'swr';
import { Eye, Camera, Play, Users, BookOpen, TrendingUp } from 'lucide-react';
import { Breadcrumbs } from './ui/breadcrumbs';
import { MetricCard } from './ui/metric-card';
import { ExportMenu } from './ui/export-menu';
import { GlassCard, Skeleton } from './ui';
import { WaterfallScrapeDialog } from './waterfall-scrape-dialog';

const fetcher = (url: string) => fetch(url).then((response) => response.json());
function SignalList({ rows, keyName, valueName }: { rows: any[]; keyName: string; valueName: string }) {
  const max = Math.max(1, ...rows.map((row) => Number(row[valueName] || 0)));
  return <div className="chart-frame mt-4 grid gap-2 p-3">{rows.slice(0, 8).map((row) => <div className="flex items-center gap-3 text-xs" key={row[keyName]}><span className="w-28 truncate text-white/55">{row[keyName]}</span><span className="h-2 flex-1 rounded-full bg-white/[.06]"><i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(4, (Number(row[valueName] || 0) / max) * 100)}%` }} /></span><b className="mono w-12 text-right">{row[valueName]}</b></div>)}</div>;
}

export default function IntelligenceDashboard() {
  const { data } = useSWR('/api/intelligence', fetcher);
  const { data: posts } = useSWR('/api/veille', fetcher);
  if (!data || !posts) return <Skeleton />;

  const top = posts.slice(0, 20).map((post: any) => ({ ...post, creator: post.competitor?.name || 'Unknown' }));
  const creatorData = data.creators.map((creator: any) => ({ creator: creator.name, posts: creator.count }));
  const platformData = Object.entries(data.platform).map(([platform, value]) => ({ platform, posts: value }));
  const weeklyViews = data.weeks.map((week: any) => ({ week: week.week, views: week.average }));
  const openCreator = (value: any) => { if (value?.creator) location.href = `/veille?creator=${encodeURIComponent(value.creator)}`; };

  return <>
    <Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Intelligence' }]} />
    <div className="page-head"><div><p className="eyebrow">CONTENT INTELLIGENCE</p><h1>Intelligence dashboard</h1><p className="muted">Turn scraped signals into original content opportunities.</p></div><ExportMenu rows={top} filename="intelligence-top-performers" /></div>
    <div className="metric-grid">
      {[[Eye, 'Scraped posts', data.totals.posts, 'metric-youtube'], [Camera, 'Instagram posts', data.totals.instagram, 'metric-instagram'], [Play, 'YouTube posts', data.totals.youtube, 'metric-youtube'], [Users, 'Creators tracked', data.totals.competitors, 'metric-green'], [BookOpen, 'Hooks in bank', data.totals.hooks, 'metric-pink'], [TrendingUp, 'Average views', data.totals.averageViews, 'metric-blue']].map(([Icon, label, value, className]: any) => <MetricCard key={label} icon={Icon} label={label} value={value} className={className} />)}
    </div>
    <div className="chart-grid-3">
      <GlassCard><h2>Posts by creator</h2><SignalList rows={creatorData} keyName="creator" valueName="posts" /></GlassCard>
      <GlassCard><h2>Platform split</h2><SignalList rows={platformData} keyName="platform" valueName="posts" /></GlassCard>
      <GlassCard><h2>Average views per week</h2><SignalList rows={weeklyViews} keyName="week" valueName="views" /></GlassCard>
    </div>
    <GlassCard><div className="section-head"><div><p className="eyebrow">TOP PERFORMERS</p><h2>Most viewed scraped posts</h2></div><ExportMenu rows={top} filename="top-performers" /></div><div className="table-wrap"><table><thead><tr><th>Creator</th><th>Platform</th><th>Title</th><th>Views</th><th>Likes</th><th>Date</th><th /></tr></thead><tbody>{top.map((post: any) => <tr className="clickable-row" key={post.id} onClick={() => { location.href = `/veille/posts/${post.id}`; }}><td>{post.creator}</td><td>{post.platform}</td><td>{post.title || 'Untitled'}</td><td>{post.views || 0}</td><td>{post.likes || 0}</td><td>{new Date(post.createdAt).toLocaleDateString('en-US')}</td><td onClick={(event) => event.stopPropagation()}><WaterfallScrapeDialog ids={[post.id]} titles={[post.title || 'Untitled']} /></td></tr>)}</tbody></table></div></GlassCard>
    <GlassCard><p className="eyebrow">HOOK PATTERNS</p><h2>Most common hook types</h2><div className="pattern-grid">{Object.entries(data.hookTypes).sort(([, a]: any, [, b]: any) => b - a).map(([type, count]: any) => <div className="pattern" key={type}><strong>{type}</strong><span>{count}</span></div>)}</div></GlassCard>
  </>;
}

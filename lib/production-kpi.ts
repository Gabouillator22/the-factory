// Single source of truth for the 5-bucket production funnel: bucket membership and colors live
// here once, consumed by the pipeline KPI widget and the dashboard so they can never drift apart.

export type Bucket = { key: string; label: string; color: string; statuses: string[] };

export const BUCKETS: Bucket[] = [
  { key: 'idea', label: 'Idea', color: '#D9B33C', statuses: ['idea'] },
  { key: 'idea_validated', label: 'Idea validated', color: '#B7C23C', statuses: ['idea_validated'] },
  { key: 'writing_scripted', label: 'Writing / Scripted', color: '#D9A23C', statuses: ['writing', 'scripted', 'script_approved'] },
  { key: 'ready_to_shoot', label: 'Ready to shoot', color: '#D97A3C', statuses: ['ready_to_shoot'] },
  { key: 'shot_editing', label: 'Shot / Editing', color: '#5B9BD5', statuses: ['shot', 'ready_to_edit', 'editing'] },
  { key: 'ready_to_post', label: 'Ready to post / Posted', color: '#55A36B', statuses: ['ready_to_post', 'posted'] },
];

export function computeBuckets(pieces: Array<{ status: string }>, target: number) {
  return BUCKETS.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    color: bucket.color,
    count: pieces.filter((p) => bucket.statuses.includes(p.status)).length,
    target,
  }));
}

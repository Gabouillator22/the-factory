export type Entity =
  | 'competitor' | 'account' | 'scraped_post' | 'transcript' | 'pillar' | 'theme'
  | 'content' | 'script' | 'hook' | 'cta' | 'resource' | 'framework' | 'carousel'
  | 'post' | 'post_metric' | 'outcome' | 'waterfall_run' | 'week' | 'batch' | 'shoot_session';

export type Relation = {
  key: string;
  from: { entity: Entity; table: string; column?: string };
  to: { entity: Entity; table: string };
  cardinality: '1-n' | 'n-1' | 'n-n' | '1-1';
  label: string;
  inverseLabel: string;
  onDelete: 'set-null' | 'cascade' | 'restrict';
  via?: string;
};

const r = (key: string, from: Relation['from'], to: Relation['to'], cardinality: Relation['cardinality'], label: string, inverseLabel: string, onDelete: Relation['onDelete'] = 'set-null', via?: string): Relation => ({ key, from, to, cardinality, label, inverseLabel, onDelete, via });

export const relations: Relation[] = [
  r('competitor.accounts', { entity: 'competitor', table: 'competitors' }, { entity: 'account', table: 'competitor_accounts' }, 'n-1', 'Accounts', 'Creator', 'cascade'),
  r('competitor.scraped_posts', { entity: 'competitor', table: 'competitors' }, { entity: 'scraped_post', table: 'scraped_posts' }, 'n-1', 'Scraped posts', 'Creator'),
  r('scraped_post.transcript', { entity: 'scraped_post', table: 'scraped_posts', column: 'transcript_id' }, { entity: 'transcript', table: 'transcripts' }, 'n-1', 'Transcript', 'Scraped posts'),
  r('pillar.source_post', { entity: 'pillar', table: 'pillars', column: 'origin_scraped_id' }, { entity: 'scraped_post', table: 'scraped_posts' }, 'n-1', 'Source post', 'Pillars generated'),
  r('pillar.promoted_from', { entity: 'pillar', table: 'pillars', column: 'origin_piece_id' }, { entity: 'content', table: 'pieces' }, 'n-1', 'Promoted from content', 'Promoted pillars'),
  r('pillar.theme', { entity: 'pillar', table: 'pillars', column: 'pillar_theme_id' }, { entity: 'theme', table: 'pillar_themes' }, 'n-1', 'Theme', 'Pillars'),
  r('content.pillar', { entity: 'content', table: 'pieces', column: 'pillar_id' }, { entity: 'pillar', table: 'pillars' }, 'n-1', 'Pillar', 'Content created'),
  r('content.parent', { entity: 'content', table: 'pieces', column: 'parent_piece_id' }, { entity: 'content', table: 'pieces' }, 'n-1', 'Parent content', 'Derived content'),
  r('content.source_post', { entity: 'content', table: 'pieces', column: 'source_scraped_id' }, { entity: 'scraped_post', table: 'scraped_posts' }, 'n-1', 'Source post', 'Content produced'),
  r('content.week', { entity: 'content', table: 'pieces', column: 'production_week_id' }, { entity: 'week', table: 'weekly_plans' }, 'n-1', 'Production week', 'Content of this week'),
  r('content.batch', { entity: 'content', table: 'pieces', column: 'batch_id' }, { entity: 'batch', table: 'batches' }, 'n-1', 'Batch', 'Content'),
  r('content.shoot_session', { entity: 'content', table: 'pieces', column: 'shoot_session_id' }, { entity: 'shoot_session', table: 'shoot_sessions' }, 'n-1', 'Shoot session', 'Content'),
  r('content.cta', { entity: 'content', table: 'pieces', column: 'cta_id' }, { entity: 'cta', table: 'ctas' }, 'n-1', 'CTA', 'Used in content'),
  r('content.framework', { entity: 'content', table: 'pieces', column: 'structure_id' }, { entity: 'framework', table: 'script_structures_lib' }, 'n-1', 'Framework', 'Used in content'),
  r('content.hooks', { entity: 'content', table: 'pieces' }, { entity: 'hook', table: 'hooks' }, 'n-n', 'Hooks', 'Used in content', 'cascade', 'piece_hooks'),
  r('content.scripts', { entity: 'content', table: 'pieces' }, { entity: 'script', table: 'scripts' }, '1-n', 'Scripts', 'Content'),
  r('content.carousel', { entity: 'content', table: 'pieces' }, { entity: 'carousel', table: 'carousels' }, '1-1', 'Carousel', 'Content'),
  r('content.posts', { entity: 'content', table: 'pieces' }, { entity: 'post', table: 'posts' }, '1-n', 'Published posts', 'Content'),
  r('content.outcomes', { entity: 'content', table: 'pieces' }, { entity: 'outcome', table: 'piece_outcomes' }, '1-n', 'Outcomes', 'Content'),
  r('content.waterfall', { entity: 'content', table: 'pieces', column: 'waterfall_run_id' }, { entity: 'waterfall_run', table: 'waterfall_runs' }, 'n-1', 'Waterfall run', 'Content'),
  r('cta.resource', { entity: 'cta', table: 'ctas', column: 'resource_id' }, { entity: 'resource', table: 'resources' }, 'n-1', 'Resource', 'CTAs'),
  r('hook.source_post', { entity: 'hook', table: 'hooks', column: 'source_scraped_id' }, { entity: 'scraped_post', table: 'scraped_posts' }, 'n-1', 'Source post', 'Hooks extracted'),
  r('post.metrics', { entity: 'post', table: 'posts' }, { entity: 'post_metric', table: 'post_metrics' }, '1-n', 'Metrics', 'Published post', 'cascade'),
];

export function relationsFor(entity: Entity): Array<Relation & { direction: 'outgoing' | 'incoming'; displayLabel: string }> {
  const result: Array<Relation & { direction: 'outgoing' | 'incoming'; displayLabel: string }> = [];
  for (const relation of relations) {
    if (relation.from.entity === entity) result.push({ ...relation, direction: 'outgoing', displayLabel: relation.label });
    else if (relation.to.entity === entity) result.push({ ...relation, direction: 'incoming', displayLabel: relation.inverseLabel });
  }
  return result;
}

export function getRelation(key: string): Relation {
  const relation = relations.find((item) => item.key === key);
  if (!relation) throw new Error(`Unknown relation: ${key}`);
  return relation;
}

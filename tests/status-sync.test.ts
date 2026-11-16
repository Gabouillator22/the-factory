// Fails if the lists of piece statuses scattered across the app disagree. Adding a status must be done
// everywhere at once (this is how idea_validated was added).
import fs from 'fs';
import path from 'path';
import { statuses } from '../lib/validation';
import { statusOrder } from '../lib/piece-transitions';
import { BUCKETS } from '../lib/production-kpi';
import { CONTENT_CREATION_STATUS_VALUES } from '../lib/piece-status-options';

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const listAfter = (src: string, marker: RegExp) => { const m = src.match(marker); if (!m) throw new Error(`marker not found: ${marker}`); return [...m[1].matchAll(/["']([a-z_]+)["']/g)].map((x) => x[1]); };
const equal = (a: string[], b: string[], label: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${label} differs.\n expected: ${b.join(',')}\n actual:   ${a.join(',')}`); };

const canonical = [...statuses] as string[];
equal(statusOrder as string[], canonical, 'lib/piece-transitions statusOrder');
equal(listAfter(read('components/production-pipeline.tsx'), /^const statuses = \[([^\]]+)\]/m), canonical, 'production-pipeline statuses');
equal(listAfter(read('components/creator-content-list.tsx'), /^const statuses = \[([^\]]+)\]/m), canonical, 'creator-content-list statuses');
equal(listAfter(read('components/content-ideas-list.tsx'), /^const statuses = \[([^\]]+)\]/m), canonical, 'content-ideas-list statuses');
const piece = read('components/piece-controls.tsx').match(/const statuses = \[([\s\S]*?)\];/)![1];
equal([...piece.matchAll(/"([a-z_]+)"/g)].map((x) => x[1]), canonical, 'piece-controls statuses');
const dashboard = listAfter(read('components/production-dashboard.tsx'), /const statuses=\[([^\]]+)\]/);
equal(dashboard, canonical.filter((s) => s !== 'posted'), 'production-dashboard statuses (no posted)');
const apiStatuses = listAfter(read('app/api/production/route.ts'), /const defaultStatuses = \[([^\]]+)\]/);
equal(apiStatuses, canonical, 'production API default statuses');
const kpi = BUCKETS.flatMap((b) => b.statuses);
equal([...new Set(kpi)].sort(), [...canonical].sort(), 'production KPI bucket coverage');
if (BUCKETS.length !== 6) throw new Error(`Expected 6 production KPI buckets, found ${BUCKETS.length}`);
const graphLabels = read('components/pillar-graph.tsx');
if (!/idea_validated:\s*['"]Idea validated['"]/.test(graphLabels)) throw new Error('pillar graph status label missing idea_validated');
if (!canonical.includes('idea_validated') || canonical.indexOf('idea_validated') !== 1) throw new Error('idea_validated must come right after idea');
if (CONTENT_CREATION_STATUS_VALUES.some((status) => !canonical.includes(status))) throw new Error('content creation includes a status outside the canonical pipeline');
if (!CONTENT_CREATION_STATUS_VALUES.includes('idea_validated')) throw new Error('content creation must offer Idea validated');
for (const file of ['components/pillar-enrichment-card.tsx', 'components/production-pipeline.tsx', 'app/api/pieces/route.ts']) {
  if (!read(file).includes('CONTENT_CREATION_STATUS_VALUES') && file !== 'components/pillar-enrichment-card.tsx') throw new Error(`${file} must use shared content creation statuses`);
  if (file === 'components/pillar-enrichment-card.tsx' && !read(file).includes('CONTENT_CREATION_STATUS_OPTIONS')) throw new Error('pillar subtopic creation must use shared status options');
}
console.log(`Status sync test passed: ${canonical.length} statuses agree across 7 ordered lists; 6 KPI buckets cover them all`);

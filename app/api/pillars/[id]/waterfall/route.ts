import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { runClaude } from '../../../../../lib/anthropic';

const configs: Record<string, { agent: string; platform: string; format: string; prompt: string }> = {
  instagram_reel: { agent: 'waterfall-instagram-reel', platform: 'instagram', format: 'short', prompt: 'instagram-reel' },
  instagram_carousel: { agent: 'waterfall-instagram-carousel', platform: 'instagram', format: 'carousel_designed', prompt: 'instagram-carousel' },
  tiktok_short: { agent: 'waterfall-tiktok-short', platform: 'tiktok', format: 'short', prompt: 'tiktok-short' },
  youtube_long: { agent: 'waterfall-youtube-long', platform: 'youtube', format: 'youtube_long', prompt: 'youtube-long' },
  x_post: { agent: 'waterfall-x-post', platform: 'x', format: 'tweet', prompt: 'x-post' },
  x_thread: { agent: 'waterfall-x-thread', platform: 'x', format: 'x_thread', prompt: 'x-thread' },
  linkedin_post: { agent: 'waterfall-linkedin-post', platform: 'linkedin', format: 'linkedin_post', prompt: 'linkedin-post' },
};
const ANGLES = ['mechanism (how it works)', 'mistake (what people get wrong)', 'contrarian reframe', 'step-by-step', 'concrete example', 'comparison (A vs B)', 'myth bust', 'checklist', 'beginner entry point', 'objection'];
const startAngle = (key: string) => ANGLES[(Object.keys(configs).indexOf(key) * 3) % ANGLES.length];
const banned = /unlock|unleash|leverage|seamless|game[- ]changer|supercharge|—|–/i;
const parse = (text: string): any => { const clean = text.replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };
const similarity = (a: string, b: string) => { const x = new Set(a.toLowerCase().split(/\W+/).filter(Boolean)); const y = new Set(b.toLowerCase().split(/\W+/).filter(Boolean)); const intersection = [...x].filter((token) => y.has(token)).length; return intersection / Math.max(1, x.size + y.size - intersection); };

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json(); const db: any = getPrisma(); const pillar = await db.pillar.findUnique({ where: { id: params.id }, include: { pillarTheme: true, pieces: { where: { deletedAt: null }, select: { title: true } } } }); if (!pillar) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 });
    const targets = (body.targets || []).map((target: any) => ({ key: String(target.key || target.format), count: Math.max(0, Math.min(50, Number(target.count || 0))) })).filter((target: any) => configs[target.key] && target.count > 0); const total = targets.reduce((sum: number, target: any) => sum + target.count, 0); if (!total || total > 50) return NextResponse.json({ error: 'Choose between 1 and 50 contents.' }, { status: 400 });
    const runId = `wfr_${crypto.randomUUID()}`; const progress: any = Object.fromEntries(targets.map((target: any) => [target.key, { requested: target.count, created: 0, status: 'queued' }])); await db.waterfallRun.create({ data: { id: runId, sourceType: 'pillar', sourceId: pillar.id, createdBy: 'agent', params: { targets, steer: body.steer || '', progress } } });
    void runWaterfall({ db, runId, pillar, targets, steer: String(body.steer || ''), progress });
    return NextResponse.json({ runId, total, progress });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

async function runWaterfall({ db, runId, pillar, targets, steer, progress }: any) {
  const queue = [...targets];
  // Share reservations across format workers so a Reel and a carousel cannot
  // independently create the same underlying idea during one run.
  const seenTitles: string[] = (pillar.pieces || []).map((piece: any) => piece.title).filter(Boolean);
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => { while (queue.length) { const target = queue.shift(); if (!target) return; progress[target.key].status = 'running'; await saveProgress(db, runId, progress, false, targets, steer); try { const config = configs[target.key]; for (let start = 0; start < target.count; start += 10) { const count = Math.min(10, target.count - start); const brand = fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8'); const common = fs.readFileSync(path.join(process.cwd(), 'prompts/waterfall/_common.md'), 'utf8'); const format = fs.readFileSync(path.join(process.cwd(), `prompts/waterfall/${config.prompt}.md`), 'utf8'); const out = await runClaude({ model: 'sonnet', agentName: config.agent, trigger: 'pillar-waterfall', inputRef: { pillarId: pillar.id, waterfallRunId: runId, format: target.key, count }, system: `${brand}\n\n=====\n\n${common}\n\n${format}\n\nReturn strict JSON only.`, jsonSchema: { type: 'object', additionalProperties: false, properties: { ideas: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { title: { type: 'string' }, angle: { type: 'string' }, who: { type: 'string' }, pain: { type: 'string' }, why: { type: 'string' }, resolution: { type: 'string' }, funnel: { type: 'string' }, hook_direction: { type: 'string' }, notes: { type: 'string' } }, required: ['title','angle','who','pain','why','resolution','funnel','hook_direction','notes'] } } }, required: ['ideas'] }, prompt: `PILLAR: ${JSON.stringify({ title: pillar.title, idea: pillar.beliefStatement, angle: pillar.angle, target: pillar.icpSegment, theme: pillar.pillarTheme?.name })}\nORIGIN: ${pillar.originType}${pillar.enrichment ? `\n\nENRICHMENT (use this as the thinking map; pick different angles and sub_topics for each idea so the batch is varied; respect icp_collision and enemies):\n${JSON.stringify({ thesis: pillar.enrichment.thesis, icp_collision: pillar.enrichment.icp_collision, pain_points: pillar.enrichment.pain_points, enemies: pillar.enrichment.enemies, angles: pillar.enrichment.angles, sub_topics: pillar.enrichment.sub_topics, hook_territory: pillar.enrichment.hook_territory }).slice(0, 4000)}` : ''}\nEXISTING_TITLES: ${seenTitles.join(' | ')}\nCOUNT: ${count + 2} (extra ideas cover duplicates; the best ${count} are kept)\nSTART_ANGLE: ${startAngle(target.key)} (begin your angle rotation here so parallel formats do not all open on the same idea)\nSTEER: ${steer}` }); const ideas = Array.isArray(parse(out.text).ideas) ? parse(out.text).ideas : []; for (const idea of ideas.slice(0, count + 2)) { if (progress[target.key].created >= target.count) break; const title = String(idea.title || '').trim(); if (!title || banned.test(title) || similarity(title, pillar.title) >= .6 || seenTitles.some((existing) => similarity(title, existing) >= .6)) continue;
      // Reserve synchronously before awaiting the insert; another worker will
      // see the title and skip it even while this row is being persisted.
      seenTitles.push(title);
      await db.piece.create({ data: { pillarId: pillar.id, status: 'idea', platform: [config.platform], format: config.format, title, angle: String(idea.angle || ''), who: String(idea.who || ''), pain: String(idea.pain || ''), why: String(idea.why || ''), resolution: String(idea.resolution || ''), funnel: ['TOFU','MOFU','BOFU'].includes(String(idea.funnel)) ? String(idea.funnel) : 'TOFU', notesText: [idea.hook_direction, idea.notes].filter(Boolean).join('\n'), archetype: config.format === 'carousel_designed' ? (String(idea.notes || '').match(/archetype:\s*([A-Za-z]+)/i)?.[1] || null) : null, waterfallRunId: runId, createdBy: 'agent', tags: ['waterfall'] } }); progress[target.key].created += 1; } } progress[target.key].status = progress[target.key].created === target.count ? 'done' : 'warning'; } catch (error) { progress[target.key].status = 'error'; progress[target.key].error = String(error); } await saveProgress(db, runId, progress, false, targets, steer); } }); await Promise.all(workers); await saveProgress(db, runId, progress, true, targets, steer);
}
async function saveProgress(db: any, runId: string, progress: any, done = false, targets: any[] = [], steer = '') { await db.waterfallRun.update({ where: { id: runId }, data: { params: { targets, steer, progress, done } } }); }

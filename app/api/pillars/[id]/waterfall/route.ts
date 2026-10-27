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
  linkedin_post: { agent: 'waterfall-linkedin-post', platform: 'linkedin', format: 'linkedin-post', prompt: 'linkedin-post' },
};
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
  const queue = [...targets]; const workers = Array.from({ length: Math.min(4, queue.length) }, async () => { while (queue.length) { const target = queue.shift(); if (!target) return; progress[target.key].status = 'running'; await saveProgress(db, runId, progress); try { const config = configs[target.key]; const existingTitles = (pillar.pieces || []).map((piece: any) => piece.title).filter(Boolean); const createdTitles: string[] = []; for (let start = 0; start < target.count; start += 10) { const count = Math.min(10, target.count - start); const common = fs.readFileSync(path.join(process.cwd(), 'prompts/waterfall/_common.md'), 'utf8'); const format = fs.readFileSync(path.join(process.cwd(), `prompts/waterfall/${config.prompt}.md`), 'utf8'); const out = await runClaude({ model: 'sonnet', agentName: config.agent, trigger: 'pillar-waterfall', inputRef: { pillarId: pillar.id, waterfallRunId: runId, format: target.key, count }, system: `${common}\n\n${format}\n\nReturn strict JSON only.`, jsonSchema: { type: 'object', additionalProperties: false, properties: { ideas: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { title: { type: 'string' }, angle: { type: 'string' }, who: { type: 'string' }, pain: { type: 'string' }, why: { type: 'string' }, funnel: { type: 'string' }, hook_direction: { type: 'string' }, notes: { type: 'string' } }, required: ['title','angle','who','pain','why','funnel','hook_direction','notes'] } } }, required: ['ideas'] }, prompt: `PILLAR: ${JSON.stringify({ title: pillar.title, idea: pillar.beliefStatement, angle: pillar.angle, target: pillar.icpSegment, theme: pillar.pillarTheme?.name })}\nORIGIN: ${pillar.originType}\nEXISTING_TITLES: ${[...existingTitles, ...createdTitles].join(' | ')}\nCOUNT: ${count}\nSTEER: ${steer}` }); const ideas = Array.isArray(parse(out.text).ideas) ? parse(out.text).ideas : []; for (const idea of ideas.slice(0, count)) { const title = String(idea.title || '').trim(); if (!title || banned.test(title) || similarity(title, pillar.title) >= .6 || [...existingTitles, ...createdTitles].some((existing) => similarity(title, existing) >= .6)) continue; await db.piece.create({ data: { pillarId: pillar.id, status: 'idea', platform: [config.platform], format: config.format, title, angle: String(idea.angle || ''), who: String(idea.who || ''), pain: String(idea.pain || ''), why: String(idea.why || ''), funnel: ['TOFU','MOFU','BOFU'].includes(String(idea.funnel)) ? String(idea.funnel) : 'TOFU', notesText: [idea.hook_direction, idea.notes].filter(Boolean).join('\n'), archetype: config.format === 'carousel_designed' ? String(idea.notes || '').replace(/^.*archetype:\s*/i, '') : null, waterfallRunId: runId, createdBy: 'agent', tags: ['waterfall'] } }); createdTitles.push(title); progress[target.key].created += 1; } } progress[target.key].status = progress[target.key].created === target.count ? 'done' : 'warning'; } catch (error) { progress[target.key].status = 'error'; progress[target.key].error = String(error); } await saveProgress(db, runId, progress); } }); await Promise.all(workers); await saveProgress(db, runId, progress, true);
}
async function saveProgress(db: any, runId: string, progress: any, done = false) { await db.waterfallRun.update({ where: { id: runId }, data: { params: { progress, done } } }); }

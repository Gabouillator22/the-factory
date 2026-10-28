import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { runClaude } from '../../../../../lib/anthropic';
import { parseJson } from '../../../../../lib/writing/layers';

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    thesis: { type: 'string' },
    bigger_picture: { type: 'string' },
    why_now: { type: 'string' },
    icp_collision: { type: 'object', additionalProperties: false, properties: { who_exactly: { type: 'string' }, moment_of_pain: { type: 'string' }, current_belief: { type: 'string' }, current_cost: { type: 'string' } }, required: ['who_exactly', 'moment_of_pain', 'current_belief', 'current_cost'] },
    pain_points: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { pain: { type: 'string' }, severity: { type: 'string' }, visible_signs: { type: 'string' } }, required: ['pain', 'severity', 'visible_signs'] } },
    enemies: { type: 'array', items: { type: 'string' } },
    angles: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, type: { type: 'string' }, promise: { type: 'string' }, best_for: { type: 'array', items: { type: 'string' } } }, required: ['name', 'type', 'promise', 'best_for'] } },
    sub_topics: { type: 'array', items: { type: 'string' } },
    frameworks: { type: 'array', items: { type: 'string' } },
    proof_directions: { type: 'array', items: { type: 'string' } },
    hook_territory: { type: 'array', items: { type: 'string' } },
    novelty: { type: 'object', additionalProperties: false, properties: { is_new: { type: 'boolean' }, what_most_say: { type: 'string' }, the_shift: { type: 'string' }, is_worth_producing: { type: 'boolean' }, why_not: { type: 'string' } }, required: ['is_new', 'what_most_say', 'the_shift', 'is_worth_producing', 'why_not'] },
    content_potential: { type: 'object', additionalProperties: false, properties: { estimated_pieces: { type: 'number' }, funnel_mix: { type: 'object', additionalProperties: false, properties: { TOFU: { type: 'string' }, MOFU: { type: 'string' }, BOFU: { type: 'string' } }, required: ['TOFU', 'MOFU', 'BOFU'] } }, required: ['estimated_pieces', 'funnel_mix'] },
    steer_applied: { type: 'string' },
  },
  required: ['thesis', 'bigger_picture', 'why_now', 'icp_collision', 'pain_points', 'enemies', 'angles', 'sub_topics', 'frameworks', 'proof_directions', 'hook_territory', 'novelty', 'content_potential', 'steer_applied'],
};

function originText(pillar: any, scraped: any, piece: any) {
  if (scraped) return `SCRAPED POST\nCreator: ${scraped.competitor?.name || 'Unknown'}\nPlatform: ${scraped.platform}\nTitle: ${scraped.title || ''}\nCaption: ${scraped.summary || ''}\nReusable angle: ${scraped.reusableAngle || ''}\nTranscript: ${String(scraped.transcript?.text || '').slice(0, 10000)}`;
  if (piece) return `CONTENT PIECE\nTitle: ${piece.title || ''}\nAngle: ${piece.angle || ''}\nNotes: ${String(piece.notesText || '').slice(0, 4000)}`;
  return `MANUAL PILLAR\nNotes: ${pillar.notes || '(none)'}`;
}

function mergeTextEdits(existing: any, incoming: any): any {
  if (typeof existing === 'string') return typeof incoming === 'string' ? incoming.slice(0, 12000) : existing;
  if (Array.isArray(existing)) {
    if (existing.every((item) => typeof item === 'string')) return Array.isArray(incoming) ? incoming.filter((item) => typeof item === 'string').slice(0, 100).map((item: string) => item.slice(0, 2000)) : existing;
    if (!Array.isArray(incoming)) return existing;
    return existing.map((item, index) => mergeTextEdits(item, incoming[index]));
  }
  if (existing && typeof existing === 'object') {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return existing;
    return Object.fromEntries(Object.entries(existing).map(([key, value]) => [key, mergeTextEdits(value, incoming[key])]));
  }
  return existing;
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db: any = getPrisma();
    const pillar = await db.pillar.findFirst({ where: { id: params.id, deletedAt: null }, select: { id: true, enrichment: true } });
    if (!pillar) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 });
    if (!pillar.enrichment || typeof pillar.enrichment !== 'object') return NextResponse.json({ error: 'Enrich this pillar before editing its analysis' }, { status: 422 });
    const body = await request.json();
    if (!body.enrichment || typeof body.enrichment !== 'object' || Array.isArray(body.enrichment)) return NextResponse.json({ error: 'Pillar analysis edits are required' }, { status: 400 });
    const enrichment = mergeTextEdits(pillar.enrichment, body.enrichment);
    const updated = await db.pillar.update({ where: { id: pillar.id }, data: { enrichment } });
    return NextResponse.json({ enrichment: updated.enrichment, enrichedAt: updated.enrichedAt });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 400 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({})); const steer = String(body.steer || '').slice(0, 1000); const db: any = getPrisma();
    const pillar = await db.pillar.findUnique({ where: { id: params.id }, include: { pillarTheme: true } });
    if (!pillar) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 });
    const [scraped, piece] = await Promise.all([pillar.originScrapedId ? db.scrapedPost.findUnique({ where: { id: pillar.originScrapedId }, include: { competitor: true, transcript: true } }) : null, pillar.originPieceId ? db.piece.findUnique({ where: { id: pillar.originPieceId } }) : null]);
    const brand = fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8');
    const enrich = fs.readFileSync(path.join(process.cwd(), 'prompts/pillar/enrich.md'), 'utf8');
    const existing = pillar.enrichment ? `\n\nEXISTING_ENRICHMENT (refine, do not restart):\n${JSON.stringify(pillar.enrichment).slice(0, 6000)}` : '';
    const prompt = `PILLAR:\ntitle: ${pillar.title}\nidea: ${pillar.beliefStatement || ''}\nangle: ${pillar.angle || ''}\ntarget: ${pillar.icpSegment || ''}\ntheme: ${pillar.pillarTheme?.name || '(none)'}\norigin_type: ${pillar.originType}\n\nORIGIN_MATERIAL:\n${originText(pillar, scraped, piece)}\n\nSTEER: ${steer || '(none)'}${existing}`;
    const out = await runClaude({ model: 'sonnet', agentName: 'pillar-enricher', trigger: 'pillar-enrich', inputRef: { pillarId: pillar.id, steer: Boolean(steer), refine: Boolean(existing) }, system: `${brand}\n\n=====\n\n${enrich}`, prompt, jsonSchema: schema, temperature: .7, maxTokens: 4000 });
    const enrichment = parseJson(out.text);
    if (!enrichment?.thesis) return NextResponse.json({ error: 'The enricher returned no usable thesis' }, { status: 502 });
    const updated = await db.pillar.update({ where: { id: pillar.id }, data: { enrichment, enrichedAt: new Date() } });
    return NextResponse.json({ enrichment, enrichedAt: updated.enrichedAt, runId: out.runId });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

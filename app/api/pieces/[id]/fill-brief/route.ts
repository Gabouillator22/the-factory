import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { runClaude } from '../../../../../lib/anthropic';
import { parseJson, cleanDashes } from '../../../../../lib/writing/layers';

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    angle: { type: 'string' },
    who: { type: 'string' },
    pain: { type: 'string' },
    why: { type: 'string' },
    resolution: { type: 'string' },
    notes: { type: 'string' },
    angle_type_used: { type: 'string' },
    sub_topics_used: { type: 'array', items: { type: 'string' } },
    title_suggestion: { type: 'string' },
    title_changed: { type: 'boolean' },
    used_fallback: { type: 'boolean' },
  },
  required: ['angle', 'who', 'pain', 'why', 'resolution', 'notes', 'angle_type_used', 'sub_topics_used', 'title_suggestion', 'title_changed', 'used_fallback'],
};

function similar(a: string, b: string) {
  const x = new Set(a.toLowerCase().split(/\W+/).filter(Boolean)); const y = new Set(b.toLowerCase().split(/\W+/).filter(Boolean));
  const inter = [...x].filter((t) => y.has(t)).length; return inter / Math.max(1, x.size + y.size - inter);
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({})); const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: params.id }, include: { pillar: true } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    if (!piece.pillarId || !piece.pillar) return NextResponse.json({ error: 'Link this content to a pillar first.' }, { status: 422 });
    const pillar = piece.pillar;
    const siblings = await db.piece.findMany({ where: { pillarId: pillar.id, id: { not: piece.id }, deletedAt: null, angle: { not: null } }, select: { angle: true, who: true, pain: true, why: true, resolution: true }, take: 30 });
    const enrichment: any = pillar.enrichment || {};
    const hasEnrichment = Boolean(enrichment.thesis);
    const prompt = `PILLAR:\n${hasEnrichment ? JSON.stringify({ thesis: enrichment.thesis, icp_collision: enrichment.icp_collision, pain_points: enrichment.pain_points, enemies: enrichment.enemies, angles: enrichment.angles, sub_topics: enrichment.sub_topics, hook_territory: enrichment.hook_territory }) : '(no enrichment yet)'}\n\nPILLAR_FALLBACK:\ntitle: ${pillar.title}\nidea: ${pillar.beliefStatement || ''}\nangle: ${pillar.angle || ''}\ntarget: ${pillar.icpSegment || ''}\n\nPIECE:\ntitle: ${piece.title || ''}\nplatform: ${(piece.platform || []).join(', ')}\nformat: ${piece.format}\n\nSIBLING_BRIEFS:\n${siblings.map((s: any, i: number) => `${i + 1}. angle: ${s.angle || ''} | who: ${s.who || ''} | pain: ${s.pain || ''} | resolution: ${s.resolution || ''}`).join('\n') || '(none yet)'}`;
    const brand = fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8');
    const agentPrompt = fs.readFileSync(path.join(process.cwd(), 'prompts/pillar/fill-piece-brief.md'), 'utf8');
    const out = await runClaude({ model: 'sonnet', agentName: 'piece-brief-filler', trigger: 'fill-brief', inputRef: { pieceId: piece.id, pillarId: pillar.id, hasEnrichment }, system: `${brand}\n\n=====\n\n${agentPrompt}`, prompt, jsonSchema: schema, temperature: .6, maxTokens: 1500 });
    const r = parseJson(out.text);
    if (!r?.angle) return NextResponse.json({ error: 'The agent returned no usable brief' }, { status: 502 });
    const data: any = { angle: cleanDashes(String(r.angle)), who: cleanDashes(String(r.who || '')), pain: cleanDashes(String(r.pain || '')), why: cleanDashes(String(r.why || '')), resolution: cleanDashes(String(r.resolution || '')), notesText: cleanDashes(String(r.notes || '')) };
    const wantsTitleChange = Boolean(body.applyTitle) && r.title_changed && r.title_suggestion && similar(piece.title || '', pillar.title) > 0.6;
    if (wantsTitleChange) data.title = cleanDashes(String(r.title_suggestion));
    const updated = await db.piece.update({ where: { id: piece.id }, data });
    return NextResponse.json({ piece: updated, meta: { angle_type_used: r.angle_type_used, sub_topics_used: r.sub_topics_used, used_fallback: r.used_fallback, title_suggestion: r.title_suggestion, title_changed: r.title_changed, title_applied: wantsTitleChange } });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

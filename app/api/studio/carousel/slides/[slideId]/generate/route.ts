import { NextRequest, NextResponse } from 'next/server';
import { startGeneration } from '../../../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';

// Starts generation(s) and returns immediately; the studio polls the carousel bundle for the result.
export async function POST(request: NextRequest, { params }: { params: { slideId: string } }) {
  try {
    const body = await request.json().catch(() => ({}));
    const count = Math.min(3, Math.max(1, Number(body.count) || 1));
    const started = [];
    for (let i = 0; i < count; i++) started.push(await startGeneration(params.slideId, { prompt: body.prompt, mode: body.mode, aspect: body.aspect, quality: body.quality, resolution: body.resolution, referenceRels: Array.isArray(body.references) ? body.references.map(String) : [], soulId: body.soulId, createdBy: body.createdBy === 'agent' ? 'agent' : 'user', note: body.note }));
    return NextResponse.json({ started });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}

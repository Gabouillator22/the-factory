import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_IMAGE_MODEL, generateImage, ProviderId } from '../../../../../lib/images/provider';

export const dynamic = 'force-dynamic';

// Manual smoke test for the studio plumbing: one image through the chosen provider.
// provider=mock never costs credits; provider=higgsfield-cli spends real Higgsfield credits.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const provider: ProviderId = body.provider === 'higgsfield-cli' ? 'higgsfield-cli' : 'mock';
    const result = await generateImage(provider, { prompt: String(body.prompt || 'test image'), model: body.model || DEFAULT_IMAGE_MODEL, aspect: body.aspect || '4:5', label: 'smoke-test' });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json({ ok: false, error: String(error) }, { status: 502 });
  }
}

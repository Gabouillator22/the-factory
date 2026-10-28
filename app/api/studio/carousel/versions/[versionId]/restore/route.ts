import { NextRequest, NextResponse } from 'next/server';
import { restoreVersion } from '../../../../../../../lib/studio/carousel';

export async function POST(_: NextRequest, { params }: { params: { versionId: string } }) {
  try { await restoreVersion(params.versionId); return NextResponse.json({ ok: true }); }
  catch (error) { return NextResponse.json({ error: String(error) }, { status: 404 }); }
}

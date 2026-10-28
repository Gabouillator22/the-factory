import { NextResponse } from 'next/server';
import { listModels } from '../../../../../lib/higgsfield/cli';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await listModels();
  return NextResponse.json(result, { status: result.ok ? 200 : result.error === 'not_installed' ? 503 : 502 });
}

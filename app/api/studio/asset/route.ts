import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { resolveAsset } from '../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';
const types: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

// Serves generated slides and uploaded references from storage/carousels only (path is validated).
export async function GET(request: NextRequest) {
  const rel = request.nextUrl.searchParams.get('p') || '';
  const abs = resolveAsset(rel);
  if (!abs) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(fs.readFileSync(abs), { headers: { 'content-type': types[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'private, max-age=3600' } });
}

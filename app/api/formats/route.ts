import { NextResponse } from 'next/server';
import { listFormats } from '../../../lib/formats';

export const dynamic = 'force-dynamic';

// Active formats for pickers, filters, charts and goals. Everything in the UI reads this, so adding or
// removing a format in Settings changes every list without a code change.
export async function GET() {
  const formats = await listFormats();
  const map: Record<string, typeof formats> = {};
  for (const f of formats) (map[f.platform] ||= []).push(f);
  return NextResponse.json({ formats, map });
}

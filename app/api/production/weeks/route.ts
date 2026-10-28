import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { listWeeks } from '../../../../lib/production-weeks';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const before = Number(query.get('before') || 4);
  const after = Number(query.get('after') || 8);
  const weeks = await listWeeks(getPrisma(), { before, after });
  return NextResponse.json({ weeks });
}

import { NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rows = await getPrisma().$queryRaw<{ data: unknown }[]>`
      SELECT public.funnel_pilotage() AS data
    `;
    const snapshot = rows[0]?.data;
    if (!snapshot || typeof snapshot !== 'object') {
      throw new Error('The funnel snapshot returned no data.');
    }
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error('[api/pilotage] Unable to load funnel snapshot:', error);
    return NextResponse.json(
      { error: 'Unable to load funnel data. Check that the funnel RPC migration has been applied.' },
      { status: 500 },
    );
  }
}

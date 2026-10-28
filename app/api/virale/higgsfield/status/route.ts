import { NextResponse } from 'next/server';
import { cliStatus } from '../../../../../lib/higgsfield/cli';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await cliStatus();
  return NextResponse.json({ cli: status, mcp: { endpoint: 'https://mcp.higgsfield.ai/mcp', auth: 'oauth', note: 'Optional second driver, not wired yet. The ~/.claude.json entry needs its static Authorization header removed.' } });
}

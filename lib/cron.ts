import { NextResponse } from 'next/server';
import { getPrisma } from './prisma';

export function authorizeCron(request: Request) {
  const expected = process.env.CRON_SECRET;
  return Boolean(expected && request.headers.get('authorization') === `Bearer ${expected}`);
}

export async function cronError(request: Request) {
  if (!authorizeCron(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const setting = await getPrisma().setting.findUnique({ where: { key: 'autonomy_enabled' } });
  if (setting?.value === false || (setting?.value && typeof setting.value === 'object' && (setting.value as any).enabled === false)) return NextResponse.json({ skipped: true, reason: 'Autonomy is disabled' });
  return null;
}

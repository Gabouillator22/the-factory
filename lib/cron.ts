import { NextResponse } from 'next/server';
import { timingSafeEqual, createHash } from 'node:crypto';
import { getPrisma } from './prisma';

export function authorizeCron(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get('authorization') || '';
  if (!expected) return false;
  const left = createHash('sha256').update(supplied).digest();
  const right = createHash('sha256').update(`Bearer ${expected}`).digest();
  return timingSafeEqual(left, right);
}

export async function cronError(request: Request) {
  if (!authorizeCron(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const setting = await getPrisma().setting.findUnique({ where: { key: 'autonomy_enabled' } });
  if (setting?.value === false || (setting?.value && typeof setting.value === 'object' && (setting.value as any).enabled === false)) return NextResponse.json({ skipped: true, reason: 'Autonomy is disabled' });
  return null;
}

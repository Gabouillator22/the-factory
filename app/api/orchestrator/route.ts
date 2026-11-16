import { NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export const dynamic = 'force-dynamic';
export async function GET() { const prisma = getPrisma(); const [runs, autonomy, brief] = await Promise.all([prisma.agentRun.findMany({ orderBy: { createdAt: 'desc' }, take: 50, include: { agent: true } }), prisma.setting.findUnique({ where: { key: 'autonomy_enabled' } }), prisma.setting.findFirst({ where: { key: { startsWith: 'daily_brief_' } }, orderBy: { updatedAt: 'desc' } })]); return NextResponse.json({ runs, autonomy: autonomy?.value ?? true, brief: brief?.value ?? null }); }

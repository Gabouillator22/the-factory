import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { cronError } from '../../../../lib/cron';
import { pickBestSlot } from '../../../../lib/posting-windows';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) { const denied = await cronError(request); if (denied) return denied; const prisma = getPrisma(); const pieces = await prisma.piece.findMany({ where: { status: 'approved', plannedPublishAt: null }, take: 5 }); const scheduled = []; for (const piece of pieces) { const platform = piece.platform[0] || 'instagram'; const slot = await pickBestSlot(platform); scheduled.push(await prisma.piece.update({ where: { id: piece.id }, data: { plannedPublishAt: slot, status: 'scheduled' } })); } return NextResponse.json({ scheduled: scheduled.map((piece) => ({ id: piece.id, plannedPublishAt: piece.plannedPublishAt })) }); }

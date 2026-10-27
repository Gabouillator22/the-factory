import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getPrisma } from '../../../lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name || body.text || '').trim();
    if (!name) return NextResponse.json({ error: 'CTA name or text is required' }, { status: 400 });
    const cta = await getPrisma().cta.create({ data: { id: `cta_manual_${randomUUID()}`, name, kind: String(body.kind || 'manual'), keyword: body.keyword ? String(body.keyword).trim().toUpperCase() : null, text: body.text ? String(body.text).trim() : name, promise: body.promise ? String(body.promise).trim() : null, active: true, resourceId: body.resourceId || null } });
    return NextResponse.json(cta, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 400 });
  }
}

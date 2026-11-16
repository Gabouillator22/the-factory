import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getPrisma } from '../../../lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Resource name is required' }, { status: 400 });
    const resource = await getPrisma().resource.create({ data: { id: `resource_${randomUUID()}`, name, kind: String(body.kind || 'pdf'), description: body.description ? String(body.description).trim() : null, url: body.url ? String(body.url).trim() : null, keyword: body.keyword ? String(body.keyword).trim().toUpperCase() : null, tags: Array.isArray(body.tags) ? body.tags : [], active: true } });
    return NextResponse.json(resource, { status: 201 });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}

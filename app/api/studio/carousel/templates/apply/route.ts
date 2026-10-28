import { NextRequest, NextResponse } from 'next/server';
import { applyTemplate } from '../../../../../../lib/studio/carousel';

export async function POST(request: NextRequest) {
  try { const { templateId, title } = await request.json(); const c = await applyTemplate(String(templateId), title ? String(title) : undefined); return NextResponse.json({ carouselId: c.id }, { status: 201 }); }
  catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}

import { NextRequest, NextResponse } from 'next/server';
import { listTemplates, saveTemplate } from '../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';
export async function GET() { return NextResponse.json({ templates: await listTemplates() }); }
export async function POST(request: NextRequest) {
  try { const { carouselId, name } = await request.json(); await saveTemplate(String(carouselId), String(name || '')); return NextResponse.json({ templates: await listTemplates() }, { status: 201 }); }
  catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}

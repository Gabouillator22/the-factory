import { NextRequest, NextResponse } from 'next/server';
import { executeCarouselRun } from '../../../../../../../lib/carousel/pipeline';
export const dynamic = 'force-dynamic';
export async function POST(_: NextRequest, { params }: { params: { id: string } }) { try { return NextResponse.json(await executeCarouselRun(params.id)); } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); } }

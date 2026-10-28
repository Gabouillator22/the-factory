import { NextResponse } from 'next/server';
import { library } from '../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';
export async function GET() { return NextResponse.json({ carousels: await library() }); }

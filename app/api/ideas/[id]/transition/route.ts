import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({ error: 'Pillars have no status or workflow transitions.' }, { status: 410 });
}

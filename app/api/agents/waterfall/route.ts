import { NextResponse } from 'next/server';
export async function POST() { return NextResponse.json({ error: 'Scraped posts and legacy sources cannot be waterfalled directly. Turn the post into a pillar first.' }, { status: 410 }); }

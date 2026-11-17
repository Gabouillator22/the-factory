import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const campaigns = [
      { key: 'empire', name: 'EMPIRE', type: 'main', progress: 0, target: 1 },
      { key: 'icon', name: 'ICON', type: 'campaign', progress: 0, target: 1 },
      { key: 'olympian', name: 'OLYMPIAN', type: 'campaign', progress: 0, target: 1 },
      { key: 'mercenary', name: 'MERCENARY', type: 'big_quest', progress: 0, target: 1 },
      { key: 'iron_discipline', name: 'IRON DISCIPLINE', type: 'always_on', progress: 0, target: 1 },
    ];

    return NextResponse.json(campaigns);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

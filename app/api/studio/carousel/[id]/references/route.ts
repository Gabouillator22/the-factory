import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { assetUrl, relPath } from '../../../../../../lib/studio/carousel';
import { storageRoot } from '../../../../../../lib/images/provider';

export const dynamic = 'force-dynamic';

const refsDir = (id: string) => path.join(storageRoot(), id, 'refs');
const list = (id: string) => (fs.existsSync(refsDir(id)) ? fs.readdirSync(refsDir(id)).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).map((f) => { const abs = path.join(refsDir(id), f); return { name: f, rel: relPath(abs), url: assetUrl(abs) }; }) : []);

export async function GET(_: NextRequest, { params }: { params: { id: string } }) { return NextResponse.json({ references: list(params.id) }); }

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const form = await request.formData();
    const files = form.getAll('files').filter((f): f is File => f instanceof File);
    if (!files.length) return NextResponse.json({ error: 'No files' }, { status: 400 });
    fs.mkdirSync(refsDir(params.id), { recursive: true });
    for (const file of files) {
      const ext = (path.extname(file.name) || '.png').toLowerCase().replace(/[^.a-z0-9]/g, '');
      if (!/^\.(png|jpe?g|webp|gif)$/.test(ext)) continue;
      fs.writeFileSync(path.join(refsDir(params.id), `${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`), Buffer.from(await file.arrayBuffer()));
    }
    return NextResponse.json({ references: list(params.id) }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

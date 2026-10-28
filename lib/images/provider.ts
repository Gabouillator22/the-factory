import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { getPrisma } from '../prisma';
import { downloadTo, generate as cliGenerate } from '../higgsfield/cli';

// One interface for every image source so the studio always works end to end and every asset says
// which provider made it. `higgsfield-cli` is the real path, `mock` gives deterministic placeholder
// PNGs for tests and offline demos. (An OpenAI gpt-image driver is deliberately not wired yet.)

export type ProviderId = 'higgsfield-cli' | 'mock';
export type ImageRequest = {
  prompt: string;
  model?: string;               // Higgsfield job_set_type, e.g. gpt_image_2
  aspect?: string;              // '4:5' | '1:1' | '3:4'
  resolution?: string;          // '2k'
  referencePaths?: string[];
  soulId?: string;
  carouselId?: string;
  label?: string;               // e.g. slide-03
  referenceAssetIds?: string[];
  params?: Record<string, string | number>; // extra model params, e.g. { quality: 'low' }
  existingGenerationId?: string; // reuse a row created up front (async studio runs)
};
export type ImageResult = { generationId: string; provider: ProviderId; localPath: string; remoteUrl: string | null; credits: number | null };

export const storageRoot = () => path.join(process.cwd(), 'storage', 'carousels');
export const DEFAULT_IMAGE_MODEL = 'gpt_image_2';

const crcTable = (() => { const t: number[] = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf: Buffer) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, crc]); };
export function makePng(width: number, height: number, rgb: [number, number, number]): Buffer {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) { row[1 + x * 3] = rgb[0]; row[2 + x * 3] = rgb[1]; row[3 + x * 3] = rgb[2]; }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const dimsFor = (aspect = '4:5') => aspect === '1:1' ? [1080, 1080] : aspect === '3:4' ? [1080, 1440] : [1080, 1350];
const hashColor = (s: string): [number, number, number] => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return [40 + (h % 160), 40 + ((h >> 8) % 160), 40 + ((h >> 16) % 160)]; };

export async function generateImage(provider: ProviderId, req: ImageRequest): Promise<ImageResult> {
  const db: any = getPrisma();
  const dir = path.join(storageRoot(), req.carouselId || '_scratch');
  const base = `${req.label || 'image'}-${Date.now()}`;
  const gen = req.existingGenerationId
    ? await db.imageGeneration.update({ where: { id: req.existingGenerationId }, data: { status: 'running' } })
    : await db.imageGeneration.create({ data: { provider, model: req.model || DEFAULT_IMAGE_MODEL, prompt: req.prompt, params: { aspect: req.aspect, resolution: req.resolution, soulId: req.soulId || null, ...(req.params || {}) }, referenceAssetIds: req.referenceAssetIds || [], status: 'running' } });
  try {
    if (provider === 'mock') {
      const [w, h] = dimsFor(req.aspect);
      fs.mkdirSync(dir, { recursive: true });
      const localPath = path.join(dir, `${base}.png`);
      fs.writeFileSync(localPath, makePng(w, h, hashColor(req.prompt)));
      await db.imageGeneration.update({ where: { id: gen.id }, data: { status: 'done', localPath } });
      return { generationId: gen.id, provider, localPath, remoteUrl: null, credits: 0 };
    }
    const callBase = { jobSetType: req.model || DEFAULT_IMAGE_MODEL, prompt: req.prompt, imagePaths: req.referencePaths, soulId: req.soulId };
    const full = { ...(req.aspect ? { aspect_ratio: req.aspect } : {}), ...(req.resolution ? { resolution: req.resolution } : {}), ...(req.params || {}) };
    // Models accept different params (only the gpt_image family takes quality/resolution). If the CLI
    // rejects an unknown param, retry with progressively fewer params instead of failing the slide.
    let r = await cliGenerate({ ...callBase, params: full });
    if (!r.ok && /unknown param/i.test(r.error || '')) r = await cliGenerate({ ...callBase, params: req.aspect ? { aspect_ratio: req.aspect } : {} });
    if (!r.ok && /unknown param/i.test(r.error || '')) r = await cliGenerate({ ...callBase, params: {} });
    if (!r.ok) throw new Error(r.error || 'generation failed');
    const localPath = await downloadTo(r.urls[0], dir, base);
    await db.imageGeneration.update({ where: { id: gen.id }, data: { status: 'done', remoteJobId: r.jobIds[0] || null, remoteUrl: r.urls[0], localPath, credits: r.credits } });
    return { generationId: gen.id, provider, localPath, remoteUrl: r.urls[0], credits: r.credits };
  } catch (error) {
    await db.imageGeneration.update({ where: { id: gen.id }, data: { status: 'failed', error: String(error).slice(0, 600) } });
    throw error;
  }
}

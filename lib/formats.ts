import { getPrisma } from './prisma';
import { FORMAT_KINDS } from './format-kinds';

export { FORMAT_KINDS, agentForKind } from './format-kinds';
export type ContentFormatRow = { id: string; platform: string; slug: string; label: string; kind: string; position: number; archived: boolean };

export const slugify = (label: string) => label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

export async function listFormats(includeArchived = false): Promise<ContentFormatRow[]> {
  const db: any = getPrisma();
  return db.contentFormat.findMany({ where: includeArchived ? {} : { archived: false }, orderBy: [{ platform: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }] });
}

export async function formatMap(): Promise<Record<string, ContentFormatRow[]>> {
  const map: Record<string, ContentFormatRow[]> = {};
  for (const f of await listFormats()) (map[f.platform] ||= []).push(f);
  return map;
}

// New content needs an active format. A piece that already has a (now archived) format can keep it.
export async function assertCompatibleFormat(platform: string, format: string, opts: { allowArchived?: boolean } = {}) {
  const db: any = getPrisma();
  const row = await db.contentFormat.findUnique({ where: { platform_slug: { platform, slug: format } } });
  if (!row || (row.archived && !opts.allowArchived)) throw new Error(`${format} is not an available content type for ${platform}. Add it in Settings > Production goals.`);
}

export async function formatKind(platform: string, format: string): Promise<string> {
  const db: any = getPrisma();
  const row = await db.contentFormat.findUnique({ where: { platform_slug: { platform, slug: format } } });
  return row?.kind || 'reel';
}

export const isKind = (kind: unknown) => FORMAT_KINDS.some((k) => k.id === kind);

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getPrisma } from '../../../../../lib/prisma';

const sortColumns: Record<string, string> = {
  newest: 'p.updated_at DESC NULLS LAST',
  oldest: 'p.updated_at ASC NULLS LAST',
  views_desc: 'p.views DESC NULLS LAST',
  views_asc: 'p.views ASC NULLS LAST',
  comments_desc: 'p.comments DESC NULLS LAST',
  comments_asc: 'p.comments ASC NULLS LAST',
};

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const query = request.nextUrl.searchParams;
  const platform = query.get('platform');
  const format = query.get('format');
  const status = query.get('status');
  const search = query.get('q')?.trim();
  const sort = sortColumns[query.get('sort') || 'newest'] || sortColumns.newest;
  const page = Math.max(1, Number(query.get('page') || 1));
  const limit = Math.min(100, Math.max(20, Number(query.get('limit') || 100)));
  const offset = (page - 1) * limit;
  const db = getPrisma();

  const lineage = Prisma.sql`(
    sp_direct.competitor_id = ${params.id}
    OR sp_pillar.competitor_id = ${params.id}
    OR i.source_competitor_id = ${params.id}
  )`;
  const baseConditions = [Prisma.sql`p.deleted_at IS NULL`, lineage];
  const itemConditions = [...baseConditions];
  if (platform) itemConditions.push(Prisma.sql`p.platform::text[] @> ARRAY[${platform}]::text[]`);
  if (format) itemConditions.push(Prisma.sql`p.format::text = ${format}`);
  if (status) itemConditions.push(Prisma.sql`p.status::text = ${status}`);
  if (search) itemConditions.push(Prisma.sql`(COALESCE(p.title, '') ILIKE ${`%${search}%`} OR COALESCE(p.notes_text, '') ILIKE ${`%${search}%`})`);
  const baseWhere = Prisma.join(baseConditions, ' AND ');
  const itemWhere = Prisma.join(itemConditions, ' AND ');

  const [items, totalRows, statsRows] = await Promise.all([
    db.$queryRaw<Array<any>>`
      SELECT DISTINCT p.id, p.title, p.platform, p.format, p.status, p.hook_text, p.views, p.likes, p.comments, p.updated_at,
        COALESCE(pl.id, i.pillar_id) AS pillar_id,
        COALESCE(pl.title, legacy_pillar.title) AS pillar_title
      FROM pieces p
      LEFT JOIN ideas i ON i.id = p.idea_id
      LEFT JOIN scraped_posts sp_direct ON sp_direct.id = p.source_scraped_id
      LEFT JOIN pillars pl ON pl.id = p.pillar_id
      LEFT JOIN scraped_posts sp_pillar ON sp_pillar.id = pl.origin_scraped_id
      LEFT JOIN ideas legacy_pillar ON legacy_pillar.id = i.pillar_id
      WHERE ${itemWhere}
      ORDER BY ${Prisma.raw(sort)}
      LIMIT ${limit} OFFSET ${offset}
    `,
    db.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT p.id) AS count
      FROM pieces p
      LEFT JOIN ideas i ON i.id = p.idea_id
      LEFT JOIN scraped_posts sp_direct ON sp_direct.id = p.source_scraped_id
      LEFT JOIN pillars pl ON pl.id = p.pillar_id
      LEFT JOIN scraped_posts sp_pillar ON sp_pillar.id = pl.origin_scraped_id
      WHERE ${itemWhere}
    `,
    db.$queryRaw<Array<any>>`
      SELECT COUNT(DISTINCT p.id) AS total,
        COUNT(DISTINCT p.id) FILTER (WHERE p.status::text = 'posted') AS published,
        COUNT(DISTINCT p.id) FILTER (WHERE p.status::text IN ('idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post')) AS in_production,
        COALESCE(SUM(p.views), 0) AS views,
        COALESCE(SUM(p.comments), 0) AS comments
      FROM pieces p
      LEFT JOIN ideas i ON i.id = p.idea_id
      LEFT JOIN scraped_posts sp_direct ON sp_direct.id = p.source_scraped_id
      LEFT JOIN pillars pl ON pl.id = p.pillar_id
      LEFT JOIN scraped_posts sp_pillar ON sp_pillar.id = pl.origin_scraped_id
      WHERE ${baseWhere}
    `,
  ]);

  const json = (value: any): any => {
    if (typeof value === 'bigint') return Number(value);
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(json);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, json(item)]));
    return value;
  };
  return NextResponse.json(json({ items, total: Number(totalRows[0]?.count || 0), page, limit, pages: Math.max(1, Math.ceil(Number(totalRows[0]?.count || 0) / limit)), stats: statsRows[0] || { total: 0, published: 0, in_production: 0, views: 0, comments: 0 } }));
}

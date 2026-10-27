import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { IDEA_SYSTEM, ICP_SHORT, parseJson, cleanDashes } from '../../../../lib/writing/layers';

const FORMAT_BY_PLATFORM: Record<string, string> = { instagram: 'short', tiktok: 'short', youtube: 'youtube_long', x: 'tweet', linkedin: 'linkedin_post' };

export async function POST(request: NextRequest) {
  try {
    const { competitorId, scrapedPostIds } = await request.json(); const db: any = getPrisma();
    const posts = await db.scrapedPost.findMany({ where: { competitorId, ...(scrapedPostIds?.length ? { id: { in: scrapedPostIds } } : {}) }, orderBy: { views: 'desc' }, take: 10, include: { competitor: true } });
    if (!posts.length) return NextResponse.json({ error: 'No posts found' }, { status: 400 });
    const out = await runClaude({ model: 'sonnet', agentName: 'creator-ideas', trigger: 'creator-ideas', inputRef: { competitorId }, system: `${IDEA_SYSTEM}\n${ICP_SHORT}\nReturn only a JSON array of 5 objects {title,rawText,platform,sourceIndex}. Original adjacent ideas for Gabriel's ICP, never copies of the posts.`, prompt: `From these posts by one creator, propose ideas adapted to Gabriel.\n${posts.map((p: any, i: number) => `[${i}] ${p.title || ''}\n${p.summary || ''}\n${p.reusableAngle || ''}`).join('\n\n')}` });
    const parsed = parseJson(out.text); const generated: any[] = Array.isArray(parsed) ? parsed : parsed.ideas || []; const created: any[] = [];
    for (const item of generated.slice(0, 8)) {
      const source = posts[Number(item.sourceIndex) || 0] || posts[0]; const platform = String(item.platform || source.platform || 'instagram').toLowerCase();
      const piece = await db.piece.create({ data: { title: cleanDashes(String(item.title)), notesText: cleanDashes(String(item.rawText || '')), status: 'idea', format: FORMAT_BY_PLATFORM[platform] || 'short', platform: [platform in FORMAT_BY_PLATFORM ? platform : 'instagram'], sourceScrapedId: source.id, tags: [`creator:${competitorId}`], createdBy: 'agent' } });
      created.push({ id: piece.id, title: piece.title, rawText: piece.notesText, platform });
    }
    return NextResponse.json({ created });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

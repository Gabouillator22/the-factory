import { NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export const dynamic = 'force-dynamic';
export async function GET(){
  const p=getPrisma();
  const [pillars,ideas,hooks,pieces,competitors,scrapedPosts]=await Promise.all([p.pillar.count(),p.idea.count({where:{deletedAt:null}}),p.hook.count(),p.piece.count({where:{deletedAt:null}}),p.competitor.count(),p.scrapedPost.count()]);
  return NextResponse.json({pillars,ideas,hooks,pieces,competitors,scrapedPosts});
}

import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
import { assertCompatibleFormat, parseFormat, parsePlatforms } from '../../../lib/validation';
export async function GET(request: NextRequest){
  const q = request.nextUrl.searchParams;
  const platform = q.get('platform');
  const status = q.get('status');
  const items = await getPrisma().piece.findMany({where:{deletedAt:null, ...(platform ? { platform: { has: platform as never } } : {}), ...(status ? { status: status as never } : {})},orderBy:{updatedAt:'desc'},take:500,include:{scripts:{take:1,orderBy:{createdAt:'desc'}},notes:{orderBy:{createdAt:'desc'}},links:true}});
  return NextResponse.json({items});
}
export async function POST(request: NextRequest){
  const body=await request.json();
  try { const hasPillar=Boolean(body.ideaId||body.pillarId); const draftWithoutPillar=body.draftWithoutPillar===true; if(!hasPillar&&!draftWithoutPillar)return NextResponse.json({error:'Choose a pillar or explicitly mark this as a draft without a pillar.'},{status:400}); const platform=parsePlatforms(body.platform||['instagram']); const format=parseFormat(body.format||'short'); assertCompatibleFormat(platform[0],format); const pillar=body.ideaId?await getPrisma().idea.findUnique({where:{id:String(body.ideaId)},select:{title:true}}):null; const item=await getPrisma().piece.create({data:{title:body.title||pillar?.title||null,format,platform,status:'idea',ideaId:body.ideaId||undefined,pillarId:body.pillarId||undefined,funnel:body.funnel||undefined,tags:draftWithoutPillar?['draft-without-pillar']:[],createdBy:'human'}}); return NextResponse.json(item,{status:201}); } catch(error) { return NextResponse.json({error:String(error)},{status:400}); }
}

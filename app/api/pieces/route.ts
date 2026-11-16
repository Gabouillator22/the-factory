import { NextRequest, NextResponse } from 'next/server';
import { PieceStatus } from '@prisma/client';
import { getPrisma } from '../../../lib/prisma';
import { assertCompatibleFormat, parseFormat, parsePlatforms } from '../../../lib/validation';
import { transitionPiece } from '../../../lib/piece-transitions';
import { CONTENT_CREATION_STATUS_VALUES } from '../../../lib/piece-status-options';
export async function GET(request: NextRequest){
  const q = request.nextUrl.searchParams;
  const platform = q.get('platform');
  const status = q.get('status');
  const pillarId = q.get('pillarId');
  const title = q.get('title');
  const createdAfter = q.get('createdAfter');
  const items = await getPrisma().piece.findMany({where:{deletedAt:null, ...(platform ? { platform: { has: platform as never } } : {}), ...(status ? { status: status as never } : {}), ...(pillarId ? { pillarId } : {}), ...(title ? { title: { contains: title, mode: 'insensitive' } } : {}), ...(createdAfter && !Number.isNaN(Date.parse(createdAfter)) ? { createdAt: { gte: new Date(createdAfter) } } : {})},orderBy:{updatedAt:'desc'},take:title ? 50 : 500,include:{scripts:{take:1,orderBy:{createdAt:'desc'}},notes:{orderBy:{createdAt:'desc'}},links:true}});
  return NextResponse.json({items});
}
export async function POST(request: NextRequest){
  const body=await request.json();
  let createdId: string | null = null;
  try {
    const hasPillar=Boolean(body.ideaId||body.pillarId); const draftWithoutPillar=body.draftWithoutPillar===true;
    if(!hasPillar&&!draftWithoutPillar)return NextResponse.json({error:'Choose a pillar or explicitly mark this as a draft without a pillar.'},{status:400});
    const title=String(body.title||'').trim(); if(!title)return NextResponse.json({error:'Give this content a working title.'},{status:400});
    const platform=parsePlatforms(body.platform||['instagram']); const format=parseFormat(body.format||'short'); await assertCompatibleFormat(platform[0],format);
    const requestedStatus=String(body.status||'idea') as PieceStatus;
    const creatableStatuses: PieceStatus[]=[...CONTENT_CREATION_STATUS_VALUES];
    if(!creatableStatuses.includes(requestedStatus))return NextResponse.json({error:'Choose a valid starting status. Approval and publishing stages require their production checks first.'},{status:400});
    const idea=String(body.idea||'').trim();
    const piece=await getPrisma().piece.create({data:{title,angle:idea||null,notesText:idea||null,format,platform,status:'idea',ideaId:body.ideaId||undefined,pillarId:body.pillarId||undefined,funnel:body.funnel||undefined,tags:draftWithoutPillar?['draft-without-pillar']:[],createdBy:'human',...(idea?{notes:{create:{body:idea,type:'idea'}}}:{})}});
    createdId=piece.id;
    const item=requestedStatus==='idea'?piece:await transitionPiece(piece.id,requestedStatus,'human','Starting status selected during quick creation');
    return NextResponse.json(item,{status:201});
  } catch(error) {
    if(createdId) await getPrisma().piece.updateMany({where:{id:createdId,deletedAt:null},data:{deletedAt:new Date()}}).catch(()=>undefined);
    return NextResponse.json({error:error instanceof Error?error.message:String(error)},{status:400});
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export async function GET(){return NextResponse.json({items:await getPrisma().editJob.findMany({orderBy:{updatedAt:'desc'},take:100})});}
export async function POST(request:NextRequest){const body=await request.json();if(!body.pieceId)return NextResponse.json({error:'pieceId is required'},{status:400});const job=await getPrisma().editJob.create({data:{pieceId:body.pieceId,inputAssetIds:body.inputAssetIds||[],status:'queued',logs:'queued — capcut-kit wrapper ready'}});return NextResponse.json(job,{status:201});}

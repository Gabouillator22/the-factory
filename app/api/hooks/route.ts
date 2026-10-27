import { NextRequest, NextResponse } from 'next/server'; import { getPrisma } from '../../../lib/prisma';
export async function GET(r:NextRequest){const q=r.nextUrl.searchParams.get('q')||'';return NextResponse.json(await getPrisma().hook.findMany({where:q?{text:{contains:q,mode:'insensitive'}}:undefined,orderBy:{usesCount:'desc'},take:500}));}
export async function POST(r:NextRequest){const b=await r.json();return NextResponse.json(await getPrisma().hook.create({data:{text:String(b.text||''),type:b.type||null,tags:[]}}),{status:201});}

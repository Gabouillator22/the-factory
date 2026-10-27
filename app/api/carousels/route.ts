import { NextRequest, NextResponse } from 'next/server'; import { getPrisma } from '../../../lib/prisma';
export async function GET(){return NextResponse.json(await getPrisma().carousel.findMany({orderBy:{createdAt:'desc'},include:{_count:{select:{slides:true}},slides:{orderBy:{position:'asc'},take:1}}}));}
export async function POST(r:NextRequest){const b=await r.json();return NextResponse.json(await getPrisma().carousel.create({data:{title:b.title||'Nouveau carrousel',archetype:b.archetype||'System'}}),{status:201});}

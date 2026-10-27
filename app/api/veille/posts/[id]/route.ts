import { NextResponse } from 'next/server'; import { getPrisma } from '../../../../../lib/prisma';
export async function GET(_:Request,{params}:{params:{id:string}}){const p=await getPrisma().scrapedPost.findUnique({where:{id:params.id},include:{competitor:true}});return p?NextResponse.json(p):NextResponse.json({error:'Post not found'},{status:404});}

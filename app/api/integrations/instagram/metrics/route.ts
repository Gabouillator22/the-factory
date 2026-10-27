import { NextResponse } from 'next/server'; import { getPrisma } from '../../../../../lib/prisma';
export async function GET(){const v=await getPrisma().setting.findUnique({where:{key:'instagram_metrics'}});return NextResponse.json(v?.value||{connected:false});}

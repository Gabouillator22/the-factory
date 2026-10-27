import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
const defaults: Record<string, string> = {'score-idea':'haiku','rewrite-hook':'sonnet','generate-script':'sonnet','hook-engine':'haiku',waterfall:'sonnet','helios-chat':'gpt_4o','instagram-reel-writer':'gpt_4o','youtube-long-form-writer':'gpt_4o','instagram-carousel-writer':'gpt_4o','x-thread-writer':'gpt_4o','x-post-writer':'gpt_4o','linkedin-post-writer':'gpt_4o','tiktok-short-writer':'gpt_4o'};
export async function GET() {
  const p=getPrisma();
  for(const [name,model] of Object.entries(defaults)) await p.agent.upsert({where:{name},create:{name,defaultModel:model as any,allowedTools:[],status:'active'},update:{}});
  const [agents,budget,runs]=await Promise.all([
    p.agent.findMany({orderBy:{name:'asc'},include:{_count:{select:{runs:true}}}}),
    p.setting.findUnique({where:{key:'ai_budget'}}),
    p.agentRun.findMany({orderBy:{createdAt:'desc'},take:100,include:{agent:{select:{name:true}}}}),
  ]);
  return NextResponse.json({agents,budget:(budget?.value as any)||{dailyLimit:10,monthlyLimit:200},runs});
}
export async function PATCH(r:NextRequest){
  const b=await r.json();const p=getPrisma();
  if(b.key==='ai_budget') return NextResponse.json(await p.setting.upsert({where:{key:'ai_budget'},create:{key:'ai_budget',value:{dailyLimit:Number(b.dailyLimit||0),monthlyLimit:Number(b.monthlyLimit||0)}},update:{value:{dailyLimit:Number(b.dailyLimit||0),monthlyLimit:Number(b.monthlyLimit||0)}}}));
  if(b.id) return NextResponse.json(await p.agent.update({where:{id:b.id},data:{defaultModel:b.defaultModel,autonomyLevel:b.autonomyLevel,budgetDaily:b.budgetDaily===null?null:Number(b.budgetDaily),status:b.status}}));
  return NextResponse.json({error:'id or key required'},{status:400});
}

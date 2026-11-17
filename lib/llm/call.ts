import { getPrisma } from '../prisma';
import { callOpenAI } from './drivers/openai';
import { callAnthropic } from './drivers/anthropic';
import { callOpenRouter } from './drivers/openrouter';
import { callOllama } from './drivers/ollama';
import { BudgetExceededError, LlmCallInput, LlmCallOutput } from './types';

const fallback:Record<string,string>={"lifesium-vision":"openai_gpt4o_mini","helios-chat":"openai_gpt4o","score-idea":"openai_gpt4o_mini","idea-scorer":"openai_gpt4o_mini","generate-hooks":"openai_gpt4o_mini","hook-engine":"openai_gpt4o","hook-filler":"openai_gpt4o","editor":"openai_gpt4o","scrape-analyzer":"openai_gpt4o_mini","scrape-transcript-analyzer":"openai_gpt4o_mini","resource-suggester":"openai_gpt4o_mini","lint-script":"openai_gpt4o_mini","generate-script":"openai_gpt4o","script-writer":"openai_gpt4o","rewrite-hook":"openai_gpt4o","hook-rewriter":"openai_gpt4o","waterfall":"openai_gpt4o","scrape-rewriter":"openai_gpt4o","platform-insights":"openai_gpt4o","creator-ideas":"openai_gpt4o","creator-brief":"openai_gpt4o","analyze-and-waterfall":"openai_gpt4o","transcript-to-piece":"openai_gpt4o"};
const tierModel=(tier:string)=>tier==='fast'?'haiku':'sonnet';
export async function callLlm(input:LlmCallInput):Promise<LlmCallOutput>{
  const prisma=getPrisma();const binding=await prisma.agentModelBinding.findUnique({where:{agentName:input.agentName},include:{model:{include:{provider:true}}}});let model:any=input.modelId?await prisma.aiModel.findUnique({where:{id:input.modelId},include:{provider:true}}):binding?.model; if(!model){const id=fallback[input.agentName] || (input.agentName.startsWith('ai-field:') ? 'openai_gpt4o_mini' : undefined);model=id?await prisma.aiModel.findUnique({where:{id},include:{provider:true}}):null;} if(!model) throw new Error(`No model binding for ${input.agentName}`);
  const provider=model.provider;
  if(!provider.enabled) throw new Error(`Provider ${provider.displayName} is disabled. Enable it in Settings → AI providers.`);
  const envKey=provider.apiKeyEnvVar?process.env[provider.apiKeyEnvVar]:undefined;if(provider.id!=='ollama'&&!envKey)throw new Error(`${provider.apiKeyEnvVar} is not configured`);
  const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);const used=await prisma.agentRun.aggregate({where:{providerId:provider.id,createdAt:{gte:monthStart}},_sum:{cost:true}});if(Number(provider.monthlyBudgetUsd)>0&&Number(used._sum.cost||0)>=Number(provider.monthlyBudgetUsd))throw new BudgetExceededError(`${provider.displayName} monthly budget exceeded`);
  const started=Date.now();const temperature=binding?.temperature??input.temperature??.7;const maxTokens=input.maxTokens??binding?.maxTokens??2000;const modelTier=model.tier||'balanced';const runAgent=await prisma.agent.upsert({where:{name:input.agentName},create:{name:input.agentName,defaultModel:tierModel(modelTier) as any,allowedTools:[],status:'active'},update:{}});const run=await prisma.agentRun.create({data:{agentId:runAgent.id,model:tierModel(modelTier) as any,providerId:provider.id,modelName:model.modelName,trigger:input.trigger||'llm',inputRef:{agentName:input.agentName,messages:input.userMessages,...(input.inputRef||{})},status:'running'}});
  try{
    let result:any;
    const common={model:model.modelName,systemPrompt:input.systemPrompt,messages:input.userMessages,temperature,maxTokens,jsonSchema:input.jsonSchema};
    if(provider.id==='anthropic')result=await callAnthropic({apiKey:envKey!,model:model.modelName,systemPrompt:input.systemPrompt,messages:input.userMessages,temperature,maxTokens,jsonSchema:input.jsonSchema});
    else if(provider.id==='openrouter')result=await callOpenRouter({...common,apiKey:envKey!});
    else if(provider.id==='ollama')result=await callOllama({...common,apiKey:'ollama'});
    else result=await callOpenAI({...common,apiKey:envKey!});
    const inputPrice=Number(model.inputPricePer1m||0),outputPrice=Number(model.outputPricePer1m||0);
    const cacheWriteTokens=result.cacheWriteTokens||0,cacheReadTokens=result.cacheReadTokens||0;
    // Anthropic cache pricing: a cache write costs 1.25x the base input price (it still has to process
    // the tokens plus store them), a cache read costs 0.1x (the discount prompt caching exists for).
    // result.tokensIn from the SDK already excludes cached tokens on a hit, so this never double-counts.
    const cost=(result.tokensIn*inputPrice+cacheWriteTokens*inputPrice*1.25+cacheReadTokens*inputPrice*0.1+result.tokensOut*outputPrice)/1_000_000;
    await prisma.agentRun.update({where:{id:run.id},data:{status:'done',tokensIn:result.tokensIn,tokensOut:result.tokensOut,cacheWriteTokens,cacheReadTokens,cost,duration:Date.now()-started,outputRef:{text:result.text}}});
    return {...result,costUsd:cost,providerId:provider.id,modelName:model.modelName,durationMs:Date.now()-started,runId:run.id};
  }catch(error){await prisma.agentRun.update({where:{id:run.id},data:{status:'failed',duration:Date.now()-started,error:String(error)}});throw error;}
}

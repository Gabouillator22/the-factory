import { callLlm } from './llm/call';

type AgentCall={model:'haiku'|'sonnet';modelId?:string;prompt:string;system:string;agentName:string;trigger?:string;inputRef?:Record<string, unknown>;chainId?:string;temperature?:number;maxTokens?:number;jsonSchema?:Record<string, unknown>};
export async function runClaude(c:AgentCall){
  const result=await callLlm({agentName:c.agentName,modelId:c.modelId,systemPrompt:c.system,userMessages:[{role:'user',content:c.prompt}],temperature:c.temperature,maxTokens:c.maxTokens,jsonSchema:c.jsonSchema,trigger:c.trigger,inputRef:c.inputRef});
  return {text:result.text,runId:result.runId,providerId:result.providerId,modelName:result.modelName};
}

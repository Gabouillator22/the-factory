import Anthropic from '@anthropic-ai/sdk';
// The system prompt built per agent (lib/writing/prompt.ts) is the same string across every call
// for a given agent+framework — only the user message (framework/inputs) changes per piece. Marking
// it as an ephemeral cache block means repeat calls (writer, editor passes, review retry — all share
// the same rules layer) pay roughly 10% of input price on the cached portion after the first call.
export async function callAnthropic(input:{apiKey:string;model:string;systemPrompt:string;messages:{role:'user'|'assistant';content:string}[];temperature:number;maxTokens:number;jsonSchema?:Record<string,unknown>}){
  const client=new Anthropic({apiKey:input.apiKey});
  const response=await client.messages.create({
    model:input.model,
    system:[{type:'text',text:input.systemPrompt,cache_control:{type:'ephemeral'}}],
    messages:input.messages,
    max_tokens:input.maxTokens,
    ...(input.jsonSchema ? { output_config: { format: { type: 'json_schema' as const, schema: input.jsonSchema } } } : {}),
  });
  const text=response.content.map(x=>x.type==='text'?x.text:'').join('');
  const usage:any=response.usage||{};
  return {
    text,
    tokensIn:usage.input_tokens||0,
    tokensOut:usage.output_tokens||0,
    cacheWriteTokens:usage.cache_creation_input_tokens||0,
    cacheReadTokens:usage.cache_read_input_tokens||0,
  };
}

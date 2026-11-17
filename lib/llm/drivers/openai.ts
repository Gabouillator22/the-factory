import OpenAI from 'openai';
export async function callOpenAI(input:{apiKey:string;baseUrl?:string;model:string;systemPrompt:string;messages:{role:'user'|'assistant';content:string;images?:string[]}[];temperature:number;maxTokens:number;jsonSchema?:Record<string, unknown>}){
  const client=new OpenAI({apiKey:input.apiKey,baseURL:input.baseUrl});
  const legacySampling=/^gpt-(3|4)/.test(input.model); // gpt-5.x / gpt-6.x / o-series reject a custom temperature
  const response=await client.responses.create({model:input.model,instructions:input.systemPrompt,input:input.messages.map(m=>m.images?.length?({role:m.role,content:[{type:'input_text',text:m.content},...m.images.map(url=>({type:'input_image',image_url:url,detail:'low'}))]}):({role:m.role,content:m.content})) as any,...(legacySampling?{temperature:input.temperature}:{}),max_output_tokens:input.maxTokens,text:input.jsonSchema?{format:{type:'json_schema',name:'factory_output',strict:true,schema:input.jsonSchema}}:{format:{type:'text'}}});
  const usage=response.usage as any;return {text:response.output_text||'',tokensIn:usage?.input_tokens||0,tokensOut:usage?.output_tokens||0};
}

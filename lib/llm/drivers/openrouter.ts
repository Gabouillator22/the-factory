import { callOpenAI } from './openai';
export function callOpenRouter(input:Parameters<typeof callOpenAI>[0]){return callOpenAI({...input,baseUrl:process.env.OPENROUTER_BASE_URL||'https://openrouter.ai/api/v1'});}

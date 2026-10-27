import { callOpenAI } from './openai';
export function callOllama(input:Parameters<typeof callOpenAI>[0]){return callOpenAI({...input,apiKey:input.apiKey||'ollama',baseUrl:process.env.OLLAMA_BASE_URL||'http://localhost:11434/v1'});}

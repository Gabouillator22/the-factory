export type LlmMessage = { role: 'user' | 'assistant'; content: string; images?: string[] };
export interface LlmCallInput { agentName: string; modelId?: string; systemPrompt: string; userMessages: LlmMessage[]; temperature?: number; maxTokens?: number; jsonSchema?: Record<string, unknown>; trigger?: string; inputRef?: Record<string, unknown>; }
export interface LlmCallOutput { text: string; json?: unknown; tokensIn: number; tokensOut: number; cacheWriteTokens?: number; cacheReadTokens?: number; costUsd: number; providerId: string; modelName: string; durationMs: number; runId: string; }
export class BudgetExceededError extends Error { constructor(message: string){super(message);this.name='BudgetExceededError';} }

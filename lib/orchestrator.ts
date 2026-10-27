import { randomUUID } from 'crypto';

export type ChainContext = Record<string, any>;
export type ChainStage = { name: string; run: (context: ChainContext) => Promise<ChainContext> };

export async function runChain(stages: ChainStage[], context: ChainContext) {
  const chainId = context.chainId || randomUUID();
  let current: ChainContext = { ...context, chainId };
  for (const stage of stages) {
    let lastError: unknown;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try { current = await stage.run(current); lastError = undefined; break; }
      catch (error) { lastError = error; if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** (attempt - 1))); }
    }
    if (lastError) throw new Error(`Workflow stage ${stage.name} failed: ${String(lastError)}`);
  }
  return current;
}

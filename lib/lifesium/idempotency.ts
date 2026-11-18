import type { Prisma } from "@prisma/client";
import { getPrisma } from "../prisma";

export class MissingIdempotencyKey extends Error {}
export async function runIdempotently<T>(request: Request, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<{ replayed: boolean; result: T }> {
  const key = request.headers.get("Idempotency-Key")?.trim();
  if (!key || key.length > 120) throw new MissingIdempotencyKey("A valid Idempotency-Key is required.");
  return getPrisma().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    const prior = await tx.lifeIdempotency.findUnique({ where: { idempotencyKey: key } });
    if (prior && prior.expiresAt.getTime() > Date.now()) return { replayed: true, result: prior.response as T };
    const result = await work(tx);
    await tx.lifeIdempotency.upsert({ where: { idempotencyKey: key }, create: { idempotencyKey: key, response: result as Prisma.InputJsonValue }, update: { response: result as Prisma.InputJsonValue, createdAt: new Date(), expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
    return { replayed: false, result };
  }, { timeout: 15000 });
}

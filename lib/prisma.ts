import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export function getPrisma() {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
    // Supabase's session pool has a small shared client cap; keep this app's
    // server-side pool bounded so concurrent page/API requests cannot exhaust it.
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 }) });
  }
  return globalForPrisma.prisma;
}

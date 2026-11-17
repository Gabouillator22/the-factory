import dotenv from "dotenv";
import { getPrisma } from "../lib/prisma";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

async function main() {
  const prisma = getPrisma();
  try {
    const [regions, habits, activeTemplates, activeMissions, artMissing, pulseRuns] = await Promise.all([
      prisma.lifeRegion.count(),
      prisma.lifeHabit.count({ where: { key: { not: null } } }),
      prisma.lifeChallengeTemplate.count({ where: { active: true } }),
      prisma.lifeMission.count({ where: { status: { in: ["proposed", "active"] } } }),
      prisma.lifeMission.count({ where: { status: { in: ["proposed", "active"] }, imageUrl: null } }),
      prisma.lifePulseRun.count(),
    ]);
    console.log(JSON.stringify({ database: "connected", regions, keyedHabits: habits, activeTemplates, activeMissions, activeMissionsWithoutStoredArt: artMissing, pulseRuns }, null, 2));
    if (regions < 13 || habits === 0 || activeTemplates === 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("L.Y.F.E doctor failed:", error instanceof Error ? error.message : "database error");
  process.exitCode = 1;
});

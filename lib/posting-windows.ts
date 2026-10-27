import { getPrisma } from './prisma';

const windows: Record<string, number[]> = { instagram: [11, 15, 19], linkedin: [9, 17], youtube: [18], x: [9, 13, 18], tiktok: [12, 18], email: [9] };

export async function pickBestSlot(platform: string, from = new Date()) {
  const used = await getPrisma().piece.findMany({ where: { plannedPublishAt: { not: null, gte: from }, status: { in: ['scheduled', 'approved'] } }, select: { plannedPublishAt: true } });
  const occupied = new Set(used.map((item) => item.plannedPublishAt?.toISOString()));
  for (let offset = 0; offset < 7; offset++) {
    const date = new Date(from); date.setDate(date.getDate() + offset);
    if ([0, 6].includes(date.getDay())) continue;
    for (const hour of windows[platform] || [11, 16]) { date.setHours(hour, 0, 0, 0); if (!occupied.has(date.toISOString())) return date; }
  }
  const fallback = new Date(from); fallback.setDate(fallback.getDate() + 7); fallback.setHours((windows[platform] || [11])[0], 0, 0, 0); return fallback;
}

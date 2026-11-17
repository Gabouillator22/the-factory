// Heat engine: 0–5, +1 missed day, −1 perfect day, locked shop at 3+, Busted at 5
import { startOfDay } from 'date-fns';

export async function getCurrentHeat(day: Date): Promise<number> {
  // Placeholder: read from DB in LOT27 migration
  return 0;
}

export async function applyHeatDelta(
  day: Date,
  delta: number,
  reason: string
): Promise<number> {
  // Placeholder: write to DB in LOT27 migration
  const dayStart = startOfDay(day);
  return 0;
}

export async function isPerfectDay(day: Date): Promise<boolean> {
  // All core habits validated before midnight
  // Placeholder: check DB in LOT27 migration
  return false;
}

export async function computeHeatAtCloseOfDay(day: Date): Promise<number> {
  const perfect = await isPerfectDay(day);
  const delta = perfect ? -1 : 1;
  return await applyHeatDelta(day, delta, perfect ? 'perfect_day' : 'missed_core_day');
}

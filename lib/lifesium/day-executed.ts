// "Day executed": the one number of the day (545-style loop adapted to L.Y.F.E).
// Three parts: the goals review, the morning steps, the five actions. Each PART weighs a third
// (the reference shows 33% with one part complete), items share their part's third.
// The percentage moves continuously; the day only COUNTS (streak, Perfect Day) when all three parts are complete.
export type Part = { done: number; total: number };
export type DayInput = { goals: Part; morning: Part; actions: Part };
export type DayExecuted = { pct: number; counts: boolean; parts: { goals: number; morning: number; actions: number }; done: number; total: number };

const clamp = (part: Part): Part => {
  const total = Math.max(0, Math.floor(part.total));
  return { total, done: Math.min(total, Math.max(0, Math.floor(part.done))) };
};
const ratio = (part: Part) => (part.total === 0 ? 0 : part.done / part.total);

export function dayExecuted(input: DayInput): DayExecuted {
  const goals = clamp(input.goals), morning = clamp(input.morning), actions = clamp(input.actions);
  const total = goals.total + morning.total + actions.total;
  const done = goals.done + morning.done + actions.done;
  // A part with nothing planned cannot be completed, so an unplanned day never counts.
  const counts = [goals, morning, actions].every((part) => part.total > 0 && part.done === part.total);
  const pct = Math.round(((ratio(goals) + ratio(morning) + ratio(actions)) / 3) * 100);
  return { pct, counts, parts: { goals: ratio(goals), morning: ratio(morning), actions: ratio(actions) }, done, total };
}

// "Day 12 of 180": position inside a program window, in Bangkok calendar days.
export function programDay(today: string, start: string, end: string) {
  const day = (value: string) => Date.UTC(+value.slice(0, 4), +value.slice(5, 7) - 1, +value.slice(8, 10));
  const total = Math.round((day(end) - day(start)) / 86_400_000) + 1;
  const current = Math.round((day(today) - day(start)) / 86_400_000) + 1;
  return { day: Math.min(Math.max(current, 0), total), total, started: current >= 1, finished: current > total };
}

// "Program average so far": mean of daily percentages over elapsed program days; a day with no data counts as 0.
export function programAverage(dailyPct: number[], elapsedDays: number) {
  if (elapsedDays <= 0) return 0;
  const sum = dailyPct.slice(0, elapsedDays).reduce((total, value) => total + Math.max(0, Math.min(100, value)), 0);
  return Math.round(sum / elapsedDays);
}
// Tier shown next to the program average. Thresholds are a L.Y.F.E choice, editable in Settings.
export const TIERS = [{ min: 90, name: "Elite" }, { min: 75, name: "Strong" }, { min: 50, name: "Building" }, { min: 0, name: "Slipping" }] as const;
export const tierFor = (average: number) => TIERS.find((tier) => average >= tier.min)!.name;

// Streak: consecutive days that COUNT, ending today (today still open does not break it) or yesterday.
export function countingStreak(days: { day: string; counts: boolean }[], today: string) {
  const counted = new Set(days.filter((item) => item.counts).map((item) => item.day));
  const step = (value: string, delta: number) => new Date(Date.UTC(+value.slice(0, 4), +value.slice(5, 7) - 1, +value.slice(8, 10) + delta)).toISOString().slice(0, 10);
  let cursor = counted.has(today) ? today : step(today, -1);
  let streak = 0;
  while (counted.has(cursor)) { streak++; cursor = step(cursor, -1); }
  return streak;
}

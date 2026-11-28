export const hasData = (value: unknown) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
export const showOps = (
  events: Array<{ start: string }> | null,
  sunrise?: string | null,
  sunset?: string | null,
) => Boolean(events?.some((event) => event.start) || sunrise || sunset);
export const showTelemetry = (history: Array<{ pct: number }> = [], xp: Array<{ xp: number }> = []) =>
  history.filter((item) => item.pct > 0).length >= 3 || xp.filter((item) => item.xp > 0).length >= 3;
export const showLog = (log: unknown[] | null | undefined) => Boolean(log?.length);

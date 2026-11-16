const zone = process.env.LIFESIUM_TZ || "Asia/Bangkok";

export function today(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function startOfDay(date = new Date()) {
  const day = today(date);
  return new Date(`${day}T00:00:00`);
}

export function isToday(date: Date | string) { return today(new Date(date)) === today(); }
export function timezone() { return zone; }

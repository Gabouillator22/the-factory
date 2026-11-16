export const RANKS = [
  { level: 75, title: "Legend" }, { level: 50, title: "Kingpin" }, { level: 35, title: "Boss" },
  { level: 20, title: "Fixer" }, { level: 10, title: "Operator" }, { level: 5, title: "Hustler" }, { level: 1, title: "Rookie" },
];
export function xpToNext(level: number) { return Math.round(100 * level ** 1.3); }
export function rankForLevel(level: number) { return RANKS.find((rank) => level >= rank.level)?.title || "Rookie"; }

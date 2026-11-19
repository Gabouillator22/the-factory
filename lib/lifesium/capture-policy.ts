export const CAPTURE_CATEGORIES = ["Social", "Work", "Gym", "Wellness", "Food", "Learning", "Content", "Errands", "Other"] as const;
export type CaptureCategory = typeof CAPTURE_CATEGORIES[number];

const HABIT_CATEGORIES: Record<CaptureCategory, string[]> = {
  Social: ["social"], Work: ["business", "work"], Gym: ["gym", "cardio", "fitness"],
  Wellness: ["health", "sleep", "stress", "sun", "wellness"], Food: ["nutrition", "food"],
  Learning: ["learning", "education"], Content: ["content", "creative"], Errands: ["errands"], Other: [],
};
const MISSION_DOMAINS: Record<CaptureCategory, string[]> = {
  Social: ["social"], Work: ["business"], Gym: ["gym", "fitness"], Wellness: ["health", "wellness"],
  Food: ["nutrition", "health"], Learning: ["learning"], Content: ["content", "creative"], Errands: ["errands"], Other: [],
};

export function isCaptureCategory(value: unknown): value is CaptureCategory {
  return typeof value === "string" && (CAPTURE_CATEGORIES as readonly string[]).includes(value);
}

export function resolveCaptureCategory(value: unknown) {
  const selected = isCaptureCategory(value) ? value : null;
  return { category: selected || "Other" as CaptureCategory, categoryChosen: selected !== null, rewardsAllowed: selected !== null && selected !== "Other" };
}

export function categoryForCaptureKind(kind?: string): CaptureCategory {
  const value = (kind || "").toLowerCase();
  if (["meal", "nutrition", "food"].includes(value)) return "Food";
  if (["gym", "cardio", "fitness"].includes(value)) return "Gym";
  if (["sleep", "sun", "health", "wellness", "stress"].includes(value)) return "Wellness";
  if (["business", "work", "desk"].includes(value)) return "Work";
  if (["social", "place"].includes(value)) return "Social";
  if (["learning", "book"].includes(value)) return "Learning";
  if (["content", "creative"].includes(value)) return "Content";
  if (["errands", "receipt"].includes(value)) return "Errands";
  return "Other";
}

export function captureCategoryAllows(category: CaptureCategory, target: { type: "habit" | "mission"; category?: string; domain?: string; title?: string }) {
  const tokens = target.type === "habit" ? HABIT_CATEGORIES[category] : MISSION_DOMAINS[category];
  if (!tokens.length) return false;
  const value = `${target.category || ""} ${target.domain || ""}`.toLowerCase();
  if (tokens.some((token) => value.includes(token))) return true;
  // Mission domain labels are occasionally broad; use title semantics only for non-generic categories.
  const title = (target.title || "").toLowerCase();
  const hints: Partial<Record<CaptureCategory, RegExp>> = {
    Social: /social|call|meet|conversation|friend|network/,
    Work: /business|client|revenue|sales|outreach|deep work|deliver|project/,
    Gym: /gym|train|workout|lift|cardio|run|bike|fitness/,
    Wellness: /wellness|sleep|recovery|sun|meditat|cold plunge|stress/,
    Food: /meal|food|nutrition|protein|cook|grocery/,
    Learning: /learn|study|read|course|practice/,
    Content: /content|record|edit|publish|creative/,
    Errands: /errand|shop|pickup|appointment|laundry/,
  };
  return Boolean(hints[category]?.test(title));
}

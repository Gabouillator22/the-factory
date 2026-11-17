import { Anchor, Binoculars, Briefcase, Camera, Coffee, Crosshair, Dumbbell, Flame, Handshake, House, Landmark, Laptop, Mountain, ShoppingBasket, Ship, Target, TreePine, Umbrella, UserRound, Utensils, Waves, Zap, type LucideIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";

// GTA-style map language: a glyph per kind of place, a colour per kind of content (Game Bible, section 10B).
export const PIN_COLOR: Record<string, string> = { main: "#D6B563", encounter: "#B36BFF", activity: "#65B4D4", collectible: "#F2F2F2", random: "#E03232", safehouse: "#ABEDAB", capture: "#8C8C8C" };
export const PIN_LABEL: Record<string, string> = { main: "Missions", encounter: "Encounters", activity: "Activities", collectible: "Places", random: "Events", safehouse: "Safehouse" };
export const RARITY_COLOR: Record<string, string> = { C: "#8C8C8C", R: "#65B4D4", E: "#B36BFF", L: "#FCB131" };
export const RARITY_NAME: Record<string, string> = { C: "Common", R: "Rare", E: "Epic", L: "Legendary" };

const ICONS: Record<string, LucideIcon> = {
  beach: Umbrella, viewpoint: Binoculars, market: ShoppingBasket, temple: Landmark, landmark: Landmark, coffee: Coffee, gym: Dumbbell, muay_thai: Flame,
  pier: Anchor, nature: TreePine, park: TreePine, watersport: Waves, adventure: Zap, island: Ship, home: House, safehouse: House, office: Briefcase,
  pool: Target, coworking: Laptop, restaurant: Utensils, client: Handshake, capture: Camera, mission: Crosshair, encounter: UserRound, mountain: Mountain,
};
export function pinIcon(category: string, pin: string): LucideIcon { return (pin === "encounter" ? ICONS.encounter : pin === "random" ? Zap : ICONS[category]) || (pin === "main" ? Crosshair : Target); }
const cache = new Map<string, string>();
export function pinSvg(category: string, pin: string, size = 18) {
  const key = `${category}:${pin}:${size}`;
  if (!cache.has(key)) { const Icon = pinIcon(category, pin); cache.set(key, renderToStaticMarkup(<Icon size={size} strokeWidth={2.2} />)); }
  return cache.get(key)!;
}

"use client";

import { create } from "zustand";

export type GtaScene = "mission_start" | "mission_passed" | "mission_failed" | "level_up" | "property_unlocked" | "badge_unlocked";
export type GtaOverlay = {
  scene: GtaScene;
  title?: string;
  subtitle?: string;
  kicker?: string;
  xp?: number;
  points?: number;
  portraitUrl?: string;
  verified?: boolean;
  backgroundUrl?: string;
};

type OverlayState = {
  queue: GtaOverlay[];
  current: GtaOverlay | null;
  enqueue: (overlay: GtaOverlay) => void;
  dismiss: () => void;
};

export const useGtaOverlayStore = create<OverlayState>((set) => ({
  queue: [],
  current: null,
  enqueue: (overlay) => set((state) => state.current ? { queue: [...state.queue, overlay] } : { current: overlay }),
  dismiss: () => set((state) => ({ current: state.queue[0] || null, queue: state.queue.slice(1) })),
}));

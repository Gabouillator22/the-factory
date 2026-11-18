"use client";

import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { DrawSVGPlugin } from "gsap/dist/DrawSVGPlugin";
import { Flip } from "gsap/dist/Flip";
import { Draggable } from "gsap/dist/Draggable";
import { InertiaPlugin } from "gsap/dist/InertiaPlugin";
import { SplitText } from "gsap/dist/SplitText";
import { CustomEase } from "gsap/dist/CustomEase";
import { MotionPathPlugin } from "gsap/dist/MotionPathPlugin";
import { Physics2DPlugin } from "gsap/dist/Physics2DPlugin";

let registered = false;
export function registerLyfeMotion() {
  if (registered) return gsap;
  gsap.registerPlugin(useGSAP, DrawSVGPlugin, Flip, Draggable, InertiaPlugin, SplitText, CustomEase, MotionPathPlugin, Physics2DPlugin);
  CustomEase.create("lyfe.out", "0.16,1,0.3,1");
  CustomEase.create("lyfe.spring", "0.34,1.56,0.64,1");
  registered = true;
  return gsap;
}

export { gsap, useGSAP };
export const lyfeMotionDuration = { micro: 0.15, ui: 0.25, emphasis: 0.45, ring: 0.6, celebration: 1.2 } as const;

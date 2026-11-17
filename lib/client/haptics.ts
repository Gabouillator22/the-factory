// Haptic feedback with the platform limits stated honestly:
// - Android / desktop Chrome: navigator.vibrate works.
// - iOS Safari has no Vibration API. iOS 18+ gives a light tick when a hidden <input type="checkbox" switch> is toggled
//   through its label, and only inside a user gesture (tap). Nothing works from timers, push or page load.
export type Haptic = "tick" | "done" | "day";
const PATTERN: Record<Haptic, number[]> = { tick: [8], done: [14, 40, 14], day: [20, 60, 20, 60, 40] };
let node: HTMLLabelElement | null = null;

function iosTick() {
  if (!node) {
    node = document.createElement("label");
    node.setAttribute("aria-hidden", "true");
    node.style.cssText = "position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox"; input.setAttribute("switch", ""); input.tabIndex = -1;
    node.appendChild(input);
    document.body.appendChild(node);
  }
  node.click();
}

export function haptic(kind: Haptic = "tick") {
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (typeof navigator.vibrate === "function") { navigator.vibrate(PATTERN[kind]); return; }
    iosTick();
    if (kind !== "tick") window.setTimeout(iosTick, 90);
    if (kind === "day") window.setTimeout(iosTick, 190);
  } catch { /* haptics are decoration, never an error */ }
}

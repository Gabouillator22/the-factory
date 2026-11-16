export type GtaSound = "ring" | "mission_passed" | "mission_failed" | "cash";
const cache = new Map<string, HTMLAudioElement>();

export function play(kind: GtaSound, loop = false) {
  if (typeof window === "undefined") return;
  const audio = cache.get(kind) || new Audio(`/sounds/${kind}.mp3`);
  cache.set(kind, audio);
  audio.volume = 0.5;
  audio.loop = loop;
  void audio.play().catch(() => {});
  if (loop) window.setTimeout(() => { audio.pause(); audio.currentTime = 0; }, 12000);
}

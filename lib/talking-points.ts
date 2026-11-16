type TalkingPointBeat = { cues?: unknown };

export function hasUsableTalkingPoints(coreIdea: unknown, legacyFrameText?: string | null): boolean {
  if (coreIdea && typeof coreIdea === "object" && "beats" in coreIdea) {
    const beats = (coreIdea as { beats?: unknown }).beats;
    if (Array.isArray(beats) && beats.some((beat: TalkingPointBeat) =>
      Array.isArray(beat?.cues) && beat.cues.some((cue) => typeof cue === "string" && cue.trim().length > 0),
    )) return true;
  }

  return typeof legacyFrameText === "string" && /^\s*[•*-]\s*\S/m.test(legacyFrameText);
}

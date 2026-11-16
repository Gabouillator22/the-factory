"use client";
import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import InfoHint from "./ui/info-hint";

const fields = [
  { key: "angle", label: "Angle" },
  { key: "who", label: "Who" },
  { key: "pain", label: "Pain" },
  { key: "why", label: "Why" },
  { key: "resolution", label: "Resolution — what they walk away with", hint: "The nameable thing they get for watching: a decision made, a step identified, a line to say. Not a feeling." },
  { key: "notesText", label: "Your take", hint: "Write your own ideas, framing, or what you specifically want to say here before generating. This goes straight to the writer as your primary source — it's how you put your own take into the script instead of getting a generic one." },
] as const;
type Field = (typeof fields)[number]["key"];
type Values = Record<Field, string | null>;
export default function ContentBriefEditor({
  id,
  values,
  inherited,
  idea,
  pillarId,
  hasPillarEnrichment,
}: {
  id: string;
  values: Values;
  inherited: Values;
  idea: string | null;
  pillarId?: string | null;
  hasPillarEnrichment?: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(values);
  const [editing, setEditing] = useState<Field | null>(null);
  const [filling, setFilling] = useState(false);
  async function save(key: Field) {
    setEditing(null);
    try {
      const response = await fetch(`/api/pieces/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [key]: draft[key]?.trim() || null }),
      });
      if (!response.ok) throw new Error();
      toast.success("Brief saved");
    } catch {
      toast.error("Could not save the brief");
    }
  }
  async function fillFromPillar() {
    setFilling(true);
    try {
      const response = await fetch(`/api/pieces/${id}/fill-brief`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applyTitle: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not fill from pillar");
      setDraft({
        angle: data.piece.angle,
        who: data.piece.who,
        pain: data.piece.pain,
        why: data.piece.why,
        resolution: data.piece.resolution,
        notesText: data.piece.notesText,
      });
      toast.success(
        data.meta?.title_applied
          ? "Brief filled from pillar — title sharpened too"
          : data.meta?.used_fallback
            ? "Brief filled from pillar (not enriched yet — enrich it for sharper angles)"
            : "Brief filled from pillar",
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not fill from pillar");
    } finally {
      setFilling(false);
    }
  }
  return (
    <section className="glass content-brief-editor" id="content-brief">
      <div className="section-head">
        <div>
          <p className="eyebrow">CONTENT BRIEF</p>
          <h2>Brief</h2>
        </div>
        {pillarId && (
          <button className="button" disabled={filling} onClick={fillFromPillar}>
            <Sparkles size={14} /> {filling ? "Filling…" : "Fill from pillar"}
          </button>
        )}
      </div>
      {pillarId && !hasPillarEnrichment && (
        <div className="brief-enrichment-note"><InfoHint>This pillar is not enriched yet. Filling still works from its basic fields; enrichment can provide sharper, more varied angles.</InfoHint><span>Pillar enrichment</span></div>
      )}
      <div className="core-idea-grid content-brief-grid">
        {fields.map((field) => (
          <div className="core-idea-field" key={field.key}>
            <span className="eyebrow brief-field-label">{field.label}
            {"hint" in field && field.hint && (
              <InfoHint>{field.hint}</InfoHint>
            )}
            </span>
            {editing === field.key ? (
              <textarea
                autoFocus
                value={draft[field.key] || ""}
                placeholder={inherited[field.key] || "Not defined"}
                onChange={(event) =>
                  setDraft({ ...draft, [field.key]: event.target.value })
                }
                onBlur={() => save(field.key)}
              />
            ) : (
              <button
                className="inline-edit"
                onClick={() => setEditing(field.key)}
              >
                <span>
                  {draft[field.key]?.trim() ||
                    inherited[field.key]?.trim() ||
                    "Not defined"}
                </span>
                <small>
                  {!draft[field.key]?.trim() && inherited[field.key]?.trim()
                    ? "Inherited from pillar · click to override"
                    : "Click to edit"}
                </small>
              </button>
            )}
          </div>
        ))}
      </div>
      {idea && (
        <details className="brief-source">
          <summary>Source idea</summary>
          <p className="detail-copy">{idea}</p>
        </details>
      )}
    </section>
  );
}


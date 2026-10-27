"use client";
import { useState } from "react";
import { toast } from "sonner";

const fields = [
  { key: "angle", label: "Angle" },
  { key: "who", label: "Who" },
  { key: "pain", label: "Pain" },
  { key: "why", label: "Why" },
  { key: "notesText", label: "Content notes" },
] as const;
type Field = (typeof fields)[number]["key"];
type Values = Record<Field, string | null>;
export default function ContentBriefEditor({
  id,
  values,
  inherited,
  idea,
}: {
  id: string;
  values: Values;
  inherited: Values;
  idea: string | null;
}) {
  const [draft, setDraft] = useState(values);
  const [editing, setEditing] = useState<Field | null>(null);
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
  return (
    <section className="glass-card" id="content-brief">
      <p className="eyebrow">CONTENT BRIEF</p>
      <h2>Shape the idea before generating</h2>
      <p className="muted">
        Review the angle and audience, then add your own context for the script
        writer.
      </p>
      <div className="core-idea-grid">
        {fields.map((field) => (
          <div className="core-idea-field" key={field.key}>
            <span className="eyebrow">{field.label}</span>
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
        <div className="content-brief">
          <p className="eyebrow">PILLAR IDEA / CONTEXT</p>
          <p className="detail-copy">{idea}</p>
        </div>
      )}
    </section>
  );
}

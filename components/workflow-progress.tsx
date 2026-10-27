import { Check } from "lucide-react";

const steps = ["Research", "Pillar", "Brief", "Script", "Shoot", "Publish"];

export function contentWorkflowIndex(
  status: string,
  hasBrief = false,
  hasScript = false,
) {
  if (["posted", "analyzed", "recycled"].includes(status)) return 5;
  if (
    [
      "to_shoot",
      "shot",
      "in_edit",
      "edited",
      "in_review",
      "approved",
      "scheduled",
    ].includes(status)
  )
    return 4;
  if (hasScript || ["scripted", "script_validated"].includes(status)) return 3;
  if (hasBrief || status === "backlog") return 2;
  return 1;
}

export default function WorkflowProgress({
  current,
  label = "Content workflow",
}: {
  current: number;
  label?: string;
}) {
  return (
    <section className="workflow-progress" aria-label={label}>
      <div className="workflow-progress-head">
        <span className="eyebrow">WORKFLOW</span>
        <span>{steps[Math.min(current, steps.length - 1)]}</span>
      </div>
      <ol>
        {steps.map((step, index) => (
          <li
            className={
              index < current ? "complete" : index === current ? "current" : ""
            }
            key={step}
          >
            <span className="workflow-dot">
              {index < current ? <Check size={11} /> : index + 1}
            </span>
            <small>{step}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}

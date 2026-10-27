import { Check } from "lucide-react";

const steps = ["Idea", "Writing", "Scripted", "Script approved", "Ready to shoot", "Shot", "Ready to edit", "Editing", "Ready to post", "Posted"];

export function contentWorkflowIndex(
  status: string,
) {
  const index = ["idea", "writing", "scripted", "script_approved", "ready_to_shoot", "shot", "ready_to_edit", "editing", "ready_to_post", "posted"].indexOf(status);
  return index < 0 ? 0 : index;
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

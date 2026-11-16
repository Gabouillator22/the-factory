import { Check } from "lucide-react";

const steps = ["Idea", "Idea validated", "Writing", "Scripted", "Script approved", "Ready to shoot", "Shot", "Ready to edit", "Editing", "Ready to post", "Posted"];
const statusIndex: Record<string, number> = {
  idea: 0, backlog: 0, analyzed: 0, recycled: 0, idea_validated: 1,
  writing: 2, scripted: 3, script_validated: 4, script_approved: 4,
  to_shoot: 5, ready_to_shoot: 5, shot: 6, ready_to_edit: 7, in_edit: 8, editing: 8,
  edited: 9, in_review: 9, approved: 9, scheduled: 9,
  ready_to_post: 9, posted: 10,
};
const statusLabel: Record<string, string> = {
  idea: "Idea", idea_validated: "Idea validated", writing: "Writing", scripted: "Scripted", script_validated: "Script approved",
  script_approved: "Script approved", to_shoot: "Ready to shoot", ready_to_shoot: "Ready to shoot",
  shot: "Shot", in_edit: "Editing", editing: "Editing", ready_to_edit: "Ready to edit",
  edited: "Ready to post", in_review: "Ready to post", approved: "Ready to post",
  scheduled: "Ready to post", ready_to_post: "Ready to post", posted: "Posted",
  backlog: "Idea", analyzed: "Idea", recycled: "Idea",
};

export function contentWorkflowIndex(
  status: string,
) {
  return statusIndex[status] ?? 0;
}

export function contentStatusLabel(status: string) {
  return statusLabel[status] || status.replaceAll("_", " ");
}

export default function WorkflowProgress({
  current,
  label = "Content workflow",
}: {
  current: number;
  label?: string;
}) {
  return (
    <section className="workflow-progress workflow-progress-compact" aria-label={label}>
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

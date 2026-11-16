import { Info } from "lucide-react";

export default function InfoHint({ children }: { children: React.ReactNode }) {
  return (
    <details className="info-hint">
      <summary aria-label="More information">
        <Info size={13} aria-hidden="true" />
      </summary>
      <span role="tooltip">{children}</span>
    </details>
  );
}

"use client";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="route-error">
      <div className="glass-card">
        <AlertTriangle size={28} />
        <p className="eyebrow">SOMETHING WENT WRONG</p>
        <h1>This page could not be loaded</h1>
        <p className="muted">
          Your data is safe. Retry the page, or return to the dashboard if the
          problem continues.
        </p>
        <div className="action-row">
          <button className="button primary" onClick={reset}>
            <RotateCcw size={15} />
            Try again
          </button>
          <a className="button" href="/">
            Go to dashboard
          </a>
        </div>
        {error.digest && (
          <small className="muted">Reference: {error.digest}</small>
        )}
      </div>
    </main>
  );
}

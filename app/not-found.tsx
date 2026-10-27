import Link from "next/link";
export default function NotFound() {
  return (
    <main className="route-error">
      <div className="glass-card">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="muted">This record may have moved or no longer exists.</p>
        <Link className="button primary" href="/">
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}

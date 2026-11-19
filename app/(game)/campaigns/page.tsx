import Link from "next/link";

export default function CampaignsPage() {
  return (
    <main className="lyfe-page lyfe-route-root">
      <p className="lyfe-kicker">CAMPAIGNS</p>
      <h1>Your active campaigns</h1>
      <section className="lyfe-card lyfe-empty">
        <strong>Campaign command is next.</strong>
        <span>The full Story menu ships in LOT31 phase 8. Your current missions remain available now.</span>
        <Link className="lyfe-button lyfe-button-primary" href="/missions">
          Open current missions
        </Link>
      </section>
    </main>
  );
}

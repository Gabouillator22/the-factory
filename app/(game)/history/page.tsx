import { EmptyState } from "../../../components/lyfe/ui";
export default function HistoryPage() {
  return (
    <div className="lyfe-page">
      <p className="lyfe-kicker">YOUR RECORD</p>
      <h1>History</h1>
      <section className="lyfe-card">
        <EmptyState
          title="History arrives in Phase 7"
          detail="Daily execution, training, and linked proof photos will be collected here."
        />
      </section>
    </div>
  );
}

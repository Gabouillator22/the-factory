import { EmptyState } from "../../../components/lyfe/ui";
export default function ShopPage() {
  return (
    <div className="lyfe-page">
      <p className="lyfe-kicker">WALLET · REWARDS</p>
      <h1>Shop</h1>
      <section className="lyfe-card">
        <EmptyState
          title="Rewards arrive in Phase 6"
          detail="The shop will use the Game Bible's point values and reward catalog."
        />
      </section>
    </div>
  );
}

import "@fontsource-variable/inter";
import "../lyfe.css";

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return <div className="lyfe-route-root">{children}</div>;
}

import { FactoryShell } from "../../components/factory-shell";

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return <FactoryShell>{children}</FactoryShell>;
}

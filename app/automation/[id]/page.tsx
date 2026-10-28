import { FactoryShell } from "../../../components/factory-shell";
import AutomationBuilder from "../../../components/automation-builder";

export default function AutomationDetailPage({ params }: { params: { id: string } }) { return <FactoryShell><AutomationBuilder id={params.id}/></FactoryShell>; }

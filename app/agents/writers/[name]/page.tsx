import { FactoryShell } from '../../../../components/factory-shell';
import WritingAgentStudio from '../../../../components/writing-agent-studio';
export default function Page({ params }: { params: { name: string } }) { return <FactoryShell><WritingAgentStudio selectedName={params.name} /></FactoryShell>; }


import WritingAgentStudio from '../../../../components/writing-agent-studio';
export default function Page({ params }: { params: { name: string } }) { return <><WritingAgentStudio selectedName={params.name} /></>; }

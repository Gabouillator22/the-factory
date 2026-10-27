import { FactoryShell } from '../../../components/factory-shell';
import ResearchBrowser from '../../../components/research-browser';

export default function Page({ params }: { params: { platform: string } }) {
  return <FactoryShell><ResearchBrowser platform={params.platform} /></FactoryShell>;
}

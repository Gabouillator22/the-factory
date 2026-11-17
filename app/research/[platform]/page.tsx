
import ResearchBrowser from '../../../components/research-browser';

export default function Page({ params }: { params: { platform: string } }) {
  return <><ResearchBrowser platform={params.platform} /></>;
}

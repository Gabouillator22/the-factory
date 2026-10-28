import { FactoryShell } from '../../../../components/factory-shell';
import CarouselWorkbench from '../../../../components/carousel-workbench';

export default function CarouselStudioPage({ params }: { params: { id: string } }) {
  return <FactoryShell><CarouselWorkbench id={params.id} /></FactoryShell>;
}

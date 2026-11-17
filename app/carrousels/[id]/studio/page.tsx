
import CarouselWorkbench from '../../../../components/carousel-workbench';

export default function CarouselStudioPage({ params }: { params: { id: string } }) {
  return <><CarouselWorkbench id={params.id} /></>;
}

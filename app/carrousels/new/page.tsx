
import { Breadcrumbs } from '../../../components/breadcrumbs';
import { CarouselIntake } from '../../../components/carousel-intake';
export default function NewCarouselPage() { return <><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Carousels', href: '/carrousels' }, { label: 'New carousel' }]} /><CarouselIntake /></>; }

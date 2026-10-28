import { FactoryShell } from '../../../components/factory-shell';
import { Breadcrumbs } from '../../../components/breadcrumbs';
import { CarouselIntake } from '../../../components/carousel-intake';
export default function NewCarouselPage() { return <FactoryShell><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Carousels', href: '/carrousels' }, { label: 'New carousel' }]} /><CarouselIntake /></FactoryShell>; }

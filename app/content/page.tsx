import { Suspense } from 'react';
import { FactoryShell } from '../../components/factory-shell';
import ContentIdeasList from '../../components/content-ideas-list';

export default function Page() {
  return <FactoryShell><Suspense fallback={<div className="skeleton-block" />}><ContentIdeasList /></Suspense></FactoryShell>;
}

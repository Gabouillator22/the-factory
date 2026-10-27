import { Suspense } from 'react';
import { FactoryShell } from '../../components/factory-shell';
import CompetitorsDashboard from '../../components/competitors-dashboard';

export default function Page() {
  return <FactoryShell><Suspense fallback={<div className="skeleton-block" />}><CompetitorsDashboard /></Suspense></FactoryShell>;
}

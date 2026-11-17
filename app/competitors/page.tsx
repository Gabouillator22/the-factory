import { Suspense } from 'react';

import CompetitorsDashboard from '../../components/competitors-dashboard';

export default function Page() {
  return <><Suspense fallback={<div className="skeleton-block" />}><CompetitorsDashboard /></Suspense></>;
}

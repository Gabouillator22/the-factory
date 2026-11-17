import { Suspense } from 'react';

import VeilleExplorer from '../../components/veille-explorer';

export default function Page() {
  return <><Suspense fallback={<div className="skeleton-block" />}><VeilleExplorer /></Suspense></>;
}

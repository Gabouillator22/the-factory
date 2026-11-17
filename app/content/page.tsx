import { Suspense } from 'react';

import ContentIdeasList from '../../components/content-ideas-list';

export default function Page() {
  return <><Suspense fallback={<div className="skeleton-block" />}><ContentIdeasList /></Suspense></>;
}

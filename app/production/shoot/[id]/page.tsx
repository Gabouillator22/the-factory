import { redirect } from 'next/navigation';

export default function LegacyShootDetailRoute() {
  redirect('/production/shoot');
}

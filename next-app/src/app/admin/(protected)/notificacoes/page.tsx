import type { Metadata } from 'next';
import { AdminNotificationsView } from '@/components/admin/AdminNotificationsView';
import { loadSystemConfiguration } from '@/server/system/composition';

export const metadata: Metadata = { title: 'Notificações | The Wine Operations' };

export default async function AdminNotificationsPage() {
  const initialSystem = await loadSystemConfiguration();
  return <AdminNotificationsView initialSystem={initialSystem} />;
}

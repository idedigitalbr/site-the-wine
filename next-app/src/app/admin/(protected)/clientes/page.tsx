import type { Metadata } from 'next';
import { AdminCustomersView } from '@/components/admin/AdminCustomersView';
import { loadAdminCustomers } from '@/server/admin/composition';
import { requireAdminSession } from '@/server/admin/auth';
import { adminCustomerQuerySchema } from '@/modules/admin/schemas/admin-schema';

export const metadata: Metadata = { title: 'Clientes | The Wine Operations' };

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminCustomersPage({ searchParams }: PageProps) {
  await requireAdminSession();
  const params = await searchParams;
  const parsed = adminCustomerQuerySchema.safeParse({
    search: typeof params.search === 'string' ? params.search : undefined,
    page: typeof params.page === 'string' ? params.page : undefined,
    sort: typeof params.sort === 'string' ? params.sort : undefined,
  });
  const query = parsed.success ? parsed.data : adminCustomerQuerySchema.parse({});
  return <AdminCustomersView initialPage={await loadAdminCustomers(query)} initialQuery={query} />;
}

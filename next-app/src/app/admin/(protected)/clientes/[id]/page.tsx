import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { parseCustomerReference } from '@/modules/admin/domain/customer-reference';
// AdminCustomerProfileView is rendered by the protected list modal.

type PageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Perfil do cliente | The Wine Operations' };

export default async function AdminCustomerProfilePage({ params }: PageProps) {
  const raw = decodeURIComponent((await params).id);
  const reference = parseCustomerReference(raw);
  if (!reference) notFound();
  redirect(`/admin/clientes?profile=${encodeURIComponent(`customer:${reference.id}`)}`);
}

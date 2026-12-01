import { NextResponse } from 'next/server';
import { loadAdminCustomerProfile } from '@/server/admin/composition';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { parseCustomerReference } from '@/modules/admin/domain/customer-reference';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdminSession();
    let raw: string;
    try { raw = decodeURIComponent((await context.params).id); } catch { return NextResponse.json({ error: 'invalid_id' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } }); }
    const reference = parseCustomerReference(raw);
    if (!reference) return NextResponse.json({ error: 'invalid_id' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
    const profile = await loadAdminCustomerProfile(`customer:${reference.id}`);
    if (!profile) return NextResponse.json({ error: 'customer_not_found' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    return NextResponse.json(profile, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
    console.error('Admin customer profile failed');
    return NextResponse.json({ error: 'customer_unavailable' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}

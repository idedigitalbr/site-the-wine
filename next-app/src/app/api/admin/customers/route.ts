import { NextRequest, NextResponse } from 'next/server';
import { adminCustomerQuerySchema } from '@/modules/admin/schemas/admin-schema';
import { loadAdminCustomers } from '@/server/admin/composition';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';

export async function GET(request: NextRequest) {
  try {
    await requireAdminSession();
    const allowed = new Set(['search', 'page', 'sort']);
    for (const key of request.nextUrl.searchParams.keys()) {
      if (!allowed.has(key) || request.nextUrl.searchParams.getAll(key).length > 1) {
        return NextResponse.json({ error: 'invalid_query' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
      }
    }
    const query = adminCustomerQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams.entries()));
    return NextResponse.json(await loadAdminCustomers(query), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
    if (error instanceof Error && error.name === 'ZodError') return NextResponse.json({ error: 'invalid_query' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
    console.error('Admin customers failed');
    return NextResponse.json({ error: 'customers_unavailable' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}

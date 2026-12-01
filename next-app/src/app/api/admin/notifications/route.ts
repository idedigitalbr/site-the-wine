import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { listNotifications } from '@/server/notifications/composition';

function requestedLimit(request: Request): number {
  const raw = Number(new URL(request.url).searchParams.get('limit') ?? '100');
  return Number.isFinite(raw) ? raw : 100;
}

function requestedChannel(request: Request): 'email' | 'whatsapp' | undefined {
  const value = new URL(request.url).searchParams.get('channel');
  if (!value) return undefined;
  if (value === 'email' || value === 'whatsapp') return value;
  throw new Error('invalid_channel');
}

export async function GET(request: Request) {
  try {
    await requireAdminSession();
    return NextResponse.json({ notifications: await listNotifications(requestedLimit(request), requestedChannel(request)) });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (error instanceof Error && error.message === 'invalid_channel') return NextResponse.json({ error: 'invalid_channel' }, { status: 400 });
    console.error('Admin notification lookup failed', error);
    return NextResponse.json({ error: 'notifications_unavailable' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { runReservationReminderCycle } from '@/server/notifications/composition';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const channel = new URL(request.url).searchParams.get('channel') ?? 'email';
    if (channel !== 'email' && channel !== 'whatsapp') return NextResponse.json({ error: 'invalid_channel' }, { status: 400 });
    return NextResponse.json(await runReservationReminderCycle(new Date(), channel));
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin reminder cycle failed', error);
    return NextResponse.json({ error: 'reminders_unavailable' }, { status: 503 });
  }
}

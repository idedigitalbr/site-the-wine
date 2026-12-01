import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { sendPendingEmailBroadcast } from '@/server/notifications/email-builder';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    await requireAdminSession();
    const messageId = Number((await context.params).id);
    if (!Number.isInteger(messageId) || messageId < 1) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
    return NextResponse.json(await sendPendingEmailBroadcast(messageId));
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder broadcast failed', error);
    return NextResponse.json({ error: 'send_failed' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { isEmailDraft, prepareEmailBroadcast } from '@/server/notifications/email-builder';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const draft = await request.json();
    if (!isEmailDraft(draft)) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    return NextResponse.json(await prepareEmailBroadcast(draft));
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder prepare failed', error);
    return NextResponse.json({ error: 'prepare_failed' }, { status: 503 });
  }
}

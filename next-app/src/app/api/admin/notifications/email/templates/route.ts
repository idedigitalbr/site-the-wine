import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { parseEmailTemplateDraft, saveEmailTemplate } from '@/server/notifications/email-builder';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const draft = parseEmailTemplateDraft(await request.json());
    if (!draft) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    return NextResponse.json({ ok: true, result: await saveEmailTemplate(draft) });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder template save failed', error);
    return NextResponse.json({ error: 'system_unavailable' }, { status: 503 });
  }
}

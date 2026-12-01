import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { renderEmailDocument } from '@/modules/notifications/domain/email-renderer';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const draft = await request.json();
    if (!draft?.document || draft.document.version !== 1) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    return NextResponse.json(renderEmailDocument(draft));
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'preview_failed' }, { status: 400 });
  }
}

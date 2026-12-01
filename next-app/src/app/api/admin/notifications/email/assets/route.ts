/* eslint-disable complexity */
import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { storeMessageDocument, storeMessageImage } from '@/server/notifications/message-assets';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
    const kind = form.get('kind');
    return NextResponse.json(kind === 'document' ? await storeMessageDocument(file) : await storeMessageImage(file));
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (error instanceof Error && error.message === 'invalid_image') return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
    if (error instanceof Error && error.message === 'invalid_document') return NextResponse.json({ error: 'invalid_document' }, { status: 400 });
    return NextResponse.json({ error: 'upload_failed' }, { status: 503 });
  }
}

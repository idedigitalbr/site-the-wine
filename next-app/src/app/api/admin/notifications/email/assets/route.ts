import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { storeMessageDocument, storeMessageImage } from '@/server/notifications/message-assets';

const KNOWN_UPLOAD_ERRORS = new Set(['invalid_image', 'invalid_document']);

function uploadErrorResponse(error: unknown): NextResponse {
  if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (error instanceof Error && KNOWN_UPLOAD_ERRORS.has(error.message)) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ error: 'upload_failed' }, { status: 503 });
}

function storeUpload(file: File, kind: FormDataEntryValue | null) {
  return kind === 'document' ? storeMessageDocument(file) : storeMessageImage(file);
}

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'invalid_image' }, { status: 400 });
    return NextResponse.json(await storeUpload(file, form.get('kind')));
  } catch (error) {
    return uploadErrorResponse(error);
  }
}

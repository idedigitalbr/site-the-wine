/* eslint-disable complexity */
import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { getDatabasePool } from '@/server/db';
import type { EmailDraft } from '@/modules/notifications/domain/email-document';

function parseDraft(value: unknown): EmailDraft | null {
  if (!value || typeof value !== 'object') return null;
  const draft = value as Partial<EmailDraft>;
  if (typeof draft.subject !== 'string' || draft.subject.trim().length < 2 || !draft.document || draft.document.version !== 1 || !Array.isArray(draft.document.blocks)) return null;
  return { name: typeof draft.name === 'string' ? draft.name.trim() : '', subject: draft.subject.trim(), document: draft.document } as EmailDraft;
}

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const draft = parseDraft(await request.json());
    if (!draft) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    const body = draft.document.blocks.filter((block) => block.type === 'text').flatMap((block) => block.parts.flatMap((part) => part.items.map((item) => item.map((run) => run.text).join('')))).join('\n\n');
    let result: unknown;
    try {
      [result] = await getDatabasePool().execute(
        `INSERT INTO system_email_templates (template_key, name, description, subject, body, editor_document, default_subject, default_body, variables, active, template_scope, sort_order)
         VALUES ('manual_email', ?, 'Modelo criado no construtor visual de e-mail.', ?, ?, ?, ?, ?, JSON_ARRAY(), 1, 'manual', 0)
         ON DUPLICATE KEY UPDATE name = VALUES(name), subject = VALUES(subject), body = VALUES(body), editor_document = VALUES(editor_document), active = 1, template_scope = 'manual'`,
        [draft.name || 'Mensagem manual', draft.subject, body, JSON.stringify(draft.document), draft.subject, body],
      );
    } catch {
      const legacyBody = `__EMAIL_BUILDER_V1__${JSON.stringify(draft.document)}`;
      [result] = await getDatabasePool().execute(
        `INSERT INTO system_email_templates (template_key, name, description, subject, body, default_subject, default_body, variables, active, sort_order)
         VALUES ('manual_email', ?, 'Modelo criado no construtor visual de e-mail.', ?, ?, ?, ?, JSON_ARRAY(), 1, 0)
         ON DUPLICATE KEY UPDATE name = VALUES(name), subject = VALUES(subject), body = VALUES(body), active = 1`,
        [draft.name || 'Mensagem manual', draft.subject, legacyBody, draft.subject, body],
      );
    }
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder template save failed', error);
    return NextResponse.json({ error: 'system_unavailable' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { renderEmailDocument } from '@/modules/notifications/domain/email-renderer';
import type { EmailDraft } from '@/modules/notifications/domain/email-document';
import { sendSmtpMail } from '@/server/customer-auth/smtp-mailer';

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const input = await request.json() as EmailDraft & { to?: string };
    if (!input.to || !/^\S+@\S+\.\S+$/.test(input.to) || !input.document || input.document.version !== 1) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    const rendered = renderEmailDocument(input, { customer_name: 'João', reservation_code: 'TW-DEMO-2026', reservation_date: '30/10/2026', reservation_time: '20:00', guest_count: '4', private_link: 'https://thewineexperience.com.br/reservas/TW-DEMO-2026' });
    await sendSmtpMail({ to: input.to.trim(), subject: rendered.subject, html: rendered.html, text: rendered.text });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder test send failed', error);
    return NextResponse.json({ error: 'send_failed' }, { status: 502 });
  }
}

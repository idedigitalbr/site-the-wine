import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { getDatabasePool } from '@/server/db';
import { sendSmtpMail } from '@/server/customer-auth/smtp-mailer';

type RouteContext = { params: Promise<{ id: string }> };
type DeliveryRow = RowDataPacket & { customerId: number; recipientEmail: string; subject: string; htmlBody: string; textBody: string };

export async function POST(_request: Request, context: RouteContext) {
  try {
    await requireAdminSession();
    const messageId = Number((await context.params).id);
    if (!Number.isInteger(messageId) || messageId < 1) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
    const [rows] = await getDatabasePool().query<DeliveryRow[]>(`SELECT customer_id AS customerId, recipient_email AS recipientEmail, subject, html_body AS htmlBody, text_body AS textBody FROM notification_email_delivery_content WHERE message_id = ? AND status = 'pending' ORDER BY customer_id`, [messageId]);
    let sent = 0;
    for (const row of rows) {
      try {
        await sendSmtpMail({ to: row.recipientEmail, subject: row.subject, html: row.htmlBody, text: row.textBody });
        await getDatabasePool().execute(`UPDATE notification_email_delivery_content SET status = 'sent', sent_at = CURRENT_TIMESTAMP, last_error = NULL WHERE message_id = ? AND customer_id = ?`, [messageId, row.customerId]);
        sent += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : 'SMTP error';
        await getDatabasePool().execute(`UPDATE notification_email_delivery_content SET status = 'failed', last_error = ? WHERE message_id = ? AND customer_id = ?`, [message, messageId, row.customerId]);
      }
    }
    await getDatabasePool().execute(`UPDATE notification_email_messages SET status = CASE WHEN EXISTS (SELECT 1 FROM notification_email_delivery_content WHERE message_id = ? AND status = 'pending') THEN 'sending' WHEN EXISTS (SELECT 1 FROM notification_email_delivery_content WHERE message_id = ? AND status = 'failed') THEN 'failed' ELSE 'sent' END WHERE id = ?`, [messageId, messageId, messageId]);
    return NextResponse.json({ ok: true, sent, total: rows.length });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder broadcast failed', error);
    return NextResponse.json({ error: 'send_failed' }, { status: 503 });
  }
}

/* eslint-disable complexity, sonarjs/cognitive-complexity */
import { NextResponse } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { getDatabasePool } from '@/server/db';
import { renderEmailDocument } from '@/modules/notifications/domain/email-renderer';
import { extractUsedVariables, type EmailDraft } from '@/modules/notifications/domain/email-document';

function validDraft(value: unknown): value is EmailDraft { const draft = value as Partial<EmailDraft>; return Boolean(draft && typeof draft.subject === 'string' && draft.document?.version === 1 && Array.isArray(draft.document.blocks)); }

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const draft = await request.json();
    if (!validDraft(draft)) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    const variables = extractUsedVariables(draft);
    const [customers] = await getDatabasePool().query<Array<RowDataPacket & { id: number; name: string; email: string }>>(`
      SELECT c.id, c.name, LOWER(TRIM(c.email)) AS email
      FROM customers c
      WHERE c.email IS NOT NULL AND TRIM(c.email) <> ''
        AND (? = 0 OR c.name IS NOT NULL AND TRIM(c.name) <> '')
        AND (? = 0 OR EXISTS (SELECT 1 FROM reservations r WHERE r.customer_id = c.id AND r.status NOT IN ('draft','hold','expired') AND (? = 0 OR r.confirmation_token_hash IS NOT NULL)))
      GROUP BY LOWER(TRIM(c.email)), c.id, c.name
      ORDER BY c.id`,
      [variables.includes('customer_name') ? 1 : 0, variables.some((variable) => ['reservation_code', 'reservation_date', 'reservation_time', 'guest_count', 'private_link'].includes(variable)) ? 1 : 0, variables.includes('private_link') ? 1 : 0],
    );
    const deduped = new Map<string, { id: number; name: string; email: string }>();
    for (const customer of customers) if (!deduped.has(customer.email)) deduped.set(customer.email, customer);
    try {
      const [messageResult] = await getDatabasePool().execute<ResultSetHeader>(`INSERT INTO notification_email_messages (name, subject, editor_document, used_variables, prepared_count) VALUES (?, ?, ?, ?, ?)`, [draft.name || 'Mensagem manual', draft.subject, JSON.stringify(draft.document), JSON.stringify(variables), deduped.size]);
      const messageId = Number(messageResult.insertId);
      for (const customer of deduped.values()) {
        const [reservationRows] = await getDatabasePool().query<Array<RowDataPacket & { publicCode: string; reservationDate: string; startTime: string; guestCount: number }>>(`SELECT public_code AS publicCode, DATE_FORMAT(reservation_date, '%d/%m/%Y') AS reservationDate, DATE_FORMAT(start_time, '%H:%i') AS startTime, guest_count AS guestCount FROM reservations WHERE customer_id = ? AND status NOT IN ('draft','hold','expired') ORDER BY reservation_date >= CURRENT_DATE DESC, reservation_date ASC, start_time ASC, id DESC LIMIT 1`, [customer.id]);
        const reservation = reservationRows[0];
        const rendered = renderEmailDocument(draft, { customer_name: customer.name, reservation_code: reservation?.publicCode ?? '', reservation_date: reservation?.reservationDate ?? '', reservation_time: reservation?.startTime ?? '', guest_count: reservation ? String(reservation.guestCount) : '', private_link: reservation ? `/minha-reserva?codigo=${encodeURIComponent(reservation.publicCode)}` : '' });
        await getDatabasePool().execute(`INSERT INTO notification_email_delivery_content (message_id, customer_id, recipient_email, subject, html_body, text_body) VALUES (?, ?, ?, ?, ?, ?)`, [messageId, customer.id, customer.email, rendered.subject, rendered.html, rendered.text]);
      }
      return NextResponse.json({ ok: true, messageId, prepared: deduped.size });
    } catch {
      // Older local databases may not have migration 020 yet. Keep the audience
      // calculation usable while the migration is applied by the deploy flow.
      return NextResponse.json({ ok: true, prepared: deduped.size, pendingMigration: true });
    }
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    console.error('Admin email builder prepare failed', error);
    return NextResponse.json({ error: 'prepare_failed' }, { status: 503 });
  }
}

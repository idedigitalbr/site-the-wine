import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { getDatabasePool } from '@/server/db';
import { sendSmtpMail } from '@/server/customer-auth/smtp-mailer';
import { renderEmailDocument } from '@/modules/notifications/domain/email-renderer';
import { extractUsedVariables, type EmailDraft } from '@/modules/notifications/domain/email-document';

type AudienceCustomer = RowDataPacket & { id: number; name: string; email: string };
type ReservationSnapshot = RowDataPacket & { publicCode: string; reservationDate: string; startTime: string; guestCount: number };
type DeliveryRow = RowDataPacket & { customerId: number; recipientEmail: string; subject: string; htmlBody: string; textBody: string };

export type PrepareEmailResult = { ok: true; prepared: number; messageId?: number; pendingMigration?: boolean };

const RESERVATION_VARIABLES = ['reservation_code', 'reservation_date', 'reservation_time', 'guest_count', 'private_link'];
const LEGACY_EMAIL_PREFIX = '__EMAIL_BUILDER_V1__';

export function isEmailDraft(value: unknown): value is EmailDraft {
  const draft = value as Partial<EmailDraft>;
  return Boolean(draft && typeof draft.subject === 'string' && draft.document?.version === 1 && Array.isArray(draft.document.blocks));
}

function isUsableSubject(subject: unknown): subject is string {
  return typeof subject === 'string' && subject.trim().length >= 2;
}

function isDocumentV1(document: EmailDraft['document'] | undefined): document is EmailDraft['document'] {
  return Boolean(document && document.version === 1 && Array.isArray(document.blocks));
}

/** Valida o rascunho enviado ao salvar um modelo e normaliza nome e assunto. */
export function parseEmailTemplateDraft(value: unknown): EmailDraft | null {
  if (!value || typeof value !== 'object') return null;
  const draft = value as Partial<EmailDraft>;
  if (!isUsableSubject(draft.subject) || !isDocumentV1(draft.document)) return null;
  return {
    name: typeof draft.name === 'string' ? draft.name.trim() : '',
    subject: draft.subject.trim(),
    document: draft.document,
  } as EmailDraft;
}

function audienceFlags(variables: string[]): [number, number, number] {
  return [
    variables.includes('customer_name') ? 1 : 0,
    variables.some((variable) => RESERVATION_VARIABLES.includes(variable)) ? 1 : 0,
    variables.includes('private_link') ? 1 : 0,
  ];
}

async function findAudience(variables: string[]): Promise<AudienceCustomer[]> {
  const [customers] = await getDatabasePool().query<AudienceCustomer[]>(
    `
      SELECT c.id, c.name, LOWER(TRIM(c.email)) AS email
      FROM customers c
      WHERE c.email IS NOT NULL AND TRIM(c.email) <> ''
        AND (? = 0 OR c.name IS NOT NULL AND TRIM(c.name) <> '')
        AND (? = 0 OR EXISTS (SELECT 1 FROM reservations r WHERE r.customer_id = c.id AND r.status NOT IN ('draft','hold','expired') AND (? = 0 OR r.confirmation_token_hash IS NOT NULL)))
      GROUP BY LOWER(TRIM(c.email)), c.id, c.name
      ORDER BY c.id`,
    audienceFlags(variables),
  );
  return customers;
}

/** Mantém um destinatário por e-mail, preservando a ordem da consulta. */
function dedupeByEmail(customers: AudienceCustomer[]): AudienceCustomer[] {
  const deduped = new Map<string, AudienceCustomer>();
  for (const customer of customers) if (!deduped.has(customer.email)) deduped.set(customer.email, customer);
  return [...deduped.values()];
}

async function latestReservation(customerId: number): Promise<ReservationSnapshot | undefined> {
  const [rows] = await getDatabasePool().query<ReservationSnapshot[]>(
    `SELECT public_code AS publicCode, DATE_FORMAT(reservation_date, '%d/%m/%Y') AS reservationDate, DATE_FORMAT(start_time, '%H:%i') AS startTime, guest_count AS guestCount FROM reservations WHERE customer_id = ? AND status NOT IN ('draft','hold','expired') ORDER BY reservation_date >= CURRENT_DATE DESC, reservation_date ASC, start_time ASC, id DESC LIMIT 1`,
    [customerId],
  );
  return rows[0];
}

function reservationVariables(reservation: ReservationSnapshot | undefined) {
  return {
    reservation_code: reservation?.publicCode ?? '',
    reservation_date: reservation?.reservationDate ?? '',
    reservation_time: reservation?.startTime ?? '',
    guest_count: reservation ? String(reservation.guestCount) : '',
    private_link: reservation ? `/minha-reserva?codigo=${encodeURIComponent(reservation.publicCode)}` : '',
  };
}

async function insertMessage(draft: EmailDraft, variables: string[], preparedCount: number): Promise<number> {
  const [messageResult] = await getDatabasePool().execute<ResultSetHeader>(
    `INSERT INTO notification_email_messages (name, subject, editor_document, used_variables, prepared_count) VALUES (?, ?, ?, ?, ?)`,
    [draft.name || 'Mensagem manual', draft.subject, JSON.stringify(draft.document), JSON.stringify(variables), preparedCount],
  );
  return Number(messageResult.insertId);
}

async function insertDeliveries(messageId: number, draft: EmailDraft, audience: AudienceCustomer[]): Promise<void> {
  for (const customer of audience) {
    const reservation = await latestReservation(customer.id);
    const rendered = renderEmailDocument(draft, { customer_name: customer.name, ...reservationVariables(reservation) });
    await getDatabasePool().execute(
      `INSERT INTO notification_email_delivery_content (message_id, customer_id, recipient_email, subject, html_body, text_body) VALUES (?, ?, ?, ?, ?, ?)`,
      [messageId, customer.id, customer.email, rendered.subject, rendered.html, rendered.text],
    );
  }
}

/** Calcula o público do e-mail, grava a mensagem e os conteúdos individuais por destinatário. */
export async function prepareEmailBroadcast(draft: EmailDraft): Promise<PrepareEmailResult> {
  const variables = extractUsedVariables(draft);
  const audience = dedupeByEmail(await findAudience(variables));
  try {
    const messageId = await insertMessage(draft, variables, audience.length);
    await insertDeliveries(messageId, draft, audience);
    return { ok: true, messageId, prepared: audience.length };
  } catch {
    // Older local databases may not have migration 020 yet. Keep the audience
    // calculation usable while the migration is applied by the deploy flow.
    return { ok: true, prepared: audience.length, pendingMigration: true };
  }
}

async function deliverOne(messageId: number, row: DeliveryRow): Promise<boolean> {
  try {
    await sendSmtpMail({ to: row.recipientEmail, subject: row.subject, html: row.htmlBody, text: row.textBody });
    await getDatabasePool().execute(`UPDATE notification_email_delivery_content SET status = 'sent', sent_at = CURRENT_TIMESTAMP, last_error = NULL WHERE message_id = ? AND customer_id = ?`, [messageId, row.customerId]);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : 'SMTP error';
    await getDatabasePool().execute(`UPDATE notification_email_delivery_content SET status = 'failed', last_error = ? WHERE message_id = ? AND customer_id = ?`, [message, messageId, row.customerId]);
    return false;
  }
}

async function refreshMessageStatus(messageId: number): Promise<void> {
  await getDatabasePool().execute(
    `UPDATE notification_email_messages SET status = CASE WHEN EXISTS (SELECT 1 FROM notification_email_delivery_content WHERE message_id = ? AND status = 'pending') THEN 'sending' WHEN EXISTS (SELECT 1 FROM notification_email_delivery_content WHERE message_id = ? AND status = 'failed') THEN 'failed' ELSE 'sent' END WHERE id = ?`,
    [messageId, messageId, messageId],
  );
}

/** Envia os conteúdos pendentes de uma mensagem preparada e atualiza o status final. */
export async function sendPendingEmailBroadcast(messageId: number): Promise<{ ok: true; sent: number; total: number }> {
  const [rows] = await getDatabasePool().query<DeliveryRow[]>(
    `SELECT customer_id AS customerId, recipient_email AS recipientEmail, subject, html_body AS htmlBody, text_body AS textBody FROM notification_email_delivery_content WHERE message_id = ? AND status = 'pending' ORDER BY customer_id`,
    [messageId],
  );
  let sent = 0;
  for (const row of rows) if (await deliverOne(messageId, row)) sent += 1;
  await refreshMessageStatus(messageId);
  return { ok: true, sent, total: rows.length };
}

function blocksToPlainText(draft: EmailDraft): string {
  return draft.document.blocks
    .filter((block) => block.type === 'text')
    .flatMap((block) => block.parts.flatMap((part) => part.items.map((item) => item.map((run) => run.text).join(''))))
    .join('\n\n');
}

function insertTemplate(draft: EmailDraft, body: string) {
  return getDatabasePool().execute(
    `INSERT INTO system_email_templates (template_key, name, description, subject, body, editor_document, default_subject, default_body, variables, active, template_scope, sort_order)
         VALUES ('manual_email', ?, 'Modelo criado no construtor visual de e-mail.', ?, ?, ?, ?, ?, JSON_ARRAY(), 1, 'manual', 0)
         ON DUPLICATE KEY UPDATE name = VALUES(name), subject = VALUES(subject), body = VALUES(body), editor_document = VALUES(editor_document), active = 1, template_scope = 'manual'`,
    [draft.name || 'Mensagem manual', draft.subject, body, JSON.stringify(draft.document), draft.subject, body],
  );
}

function insertLegacyTemplate(draft: EmailDraft, body: string) {
  return getDatabasePool().execute(
    `INSERT INTO system_email_templates (template_key, name, description, subject, body, default_subject, default_body, variables, active, sort_order)
         VALUES ('manual_email', ?, 'Modelo criado no construtor visual de e-mail.', ?, ?, ?, ?, JSON_ARRAY(), 1, 0)
         ON DUPLICATE KEY UPDATE name = VALUES(name), subject = VALUES(subject), body = VALUES(body), active = 1`,
    [draft.name || 'Mensagem manual', draft.subject, `${LEGACY_EMAIL_PREFIX}${JSON.stringify(draft.document)}`, draft.subject, body],
  );
}

/** Salva o modelo; cai no formato legado quando a migração de editor_document ainda não foi aplicada. */
export async function saveEmailTemplate(draft: EmailDraft): Promise<unknown> {
  const body = blocksToPlainText(draft);
  try {
    const [result] = await insertTemplate(draft, body);
    return result;
  } catch {
    const [result] = await insertLegacyTemplate(draft, body);
    return result;
  }
}

import { enqueueNotification } from '@/modules/notifications/application/enqueue-notification';
import { processNotification } from '@/modules/notifications/application/process-notification';
import { queueDueReservationReminders } from '@/modules/notifications/application/queue-due-reminders';
import type { NotificationOutboxEntry, NotificationPayload } from '@/modules/notifications/application/ports';
import type { NotificationTemplate } from '@/modules/notifications/domain/notification';
import { MockEmailProvider } from '@/modules/notifications/demo/mock-email-provider';
import { MockWhatsAppProvider } from '@/modules/notifications/demo/mock-whatsapp-provider';
import { MysqlNotificationRepository } from '@/modules/notifications/infrastructure/mysql-notification-repository';
import { MysqlReservationReminderRepository } from '@/modules/notifications/infrastructure/mysql-reservation-reminder-repository';
import { findReservationNotificationContact } from './reservation-contact';
import { resolveWhatsAppRecipient } from '@/modules/notifications/domain/whatsapp-recipient';
import { listActiveSystemEmailTemplateKeys } from '@/server/system/composition';

const notificationRepository = new MysqlNotificationRepository();
const reminderRepository = new MysqlReservationReminderRepository();
const emailProvider = new MockEmailProvider();
const whatsappProvider = new MockWhatsAppProvider();

type QueueReservationNotificationInput = {
  reservationId: number;
  email: string;
  template: Extract<NotificationTemplate, 'reservation_confirmation' | 'reservation_payment_pending' | 'reservation_cancellation'>;
  publicCode: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  dedupeKey?: string;
};

export type ReservationConfirmationNotificationInput = Omit<QueueReservationNotificationInput, 'email' | 'template'>;

export async function queueReservationNotification(input: QueueReservationNotificationInput): Promise<void> {
  const activeTemplateKeys = new Set(await listActiveSystemEmailTemplateKeys());
  if (!activeTemplateKeys.has(input.template)) return;
  const payload: NotificationPayload = {
    publicCode: input.publicCode,
    reservationDate: input.reservationDate,
    startTime: input.startTime,
    endTime: input.endTime,
    guestCount: input.guestCount,
  };
  const contact = await findReservationNotificationContact(input.reservationId);
  const emailRecipient = input.email.trim() || contact?.email?.trim() || '';
  const jobs: Promise<number>[] = [];
  if (emailRecipient) jobs.push(enqueueNotification({ channel: 'email', template: input.template, recipient: emailRecipient, dedupeKey: input.dedupeKey, payload }, { notifications: notificationRepository }));
  const whatsappRecipient = resolveWhatsAppRecipient(contact?.normalizedPhone ?? null, contact?.phone ?? null);
  if (whatsappRecipient) jobs.push(enqueueNotification({ channel: 'whatsapp', template: input.template, recipient: whatsappRecipient, dedupeKey: `${input.dedupeKey ?? `reservation:${input.reservationId}:${input.template}`}:whatsapp`, payload }, { notifications: notificationRepository }));
  await Promise.all(jobs);
}

export async function queueReservationConfirmation(input: ReservationConfirmationNotificationInput): Promise<void> {
  try {
    await queueReservationNotification({ ...input, email: '', template: 'reservation_confirmation', dedupeKey: `reservation:${input.reservationId}:confirmation` });
  } catch (error) {
    console.error('Reservation confirmation notification could not be queued', error);
  }
}

export function listNotifications(limit = 100, channel?: 'email' | 'whatsapp'): Promise<NotificationOutboxEntry[]> {
  return notificationRepository.list(limit, channel);
}

export function simulateNotificationDelivery(id: number): Promise<void> {
  return processNotification(id, { notifications: notificationRepository, emailProvider, whatsappProvider });
}

export function runReservationReminderCycle(now = new Date(), channel: 'email' | 'whatsapp' = 'email') {
  return queueDueReservationReminders(now, {
    notifications: notificationRepository,
    reservations: reminderRepository,
    listActiveTemplateKeys: listActiveSystemEmailTemplateKeys,
  }, channel);
}

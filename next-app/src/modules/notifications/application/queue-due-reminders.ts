import type {
  NotificationRepository,
  ReservationReminderRepository,
  ReminderReservationCandidate,
} from './ports';
import { isReminderDue, reminderDefinitions } from '../domain/reminder';

export type QueueDueRemindersDependencies = {
  notifications: NotificationRepository;
  reservations: ReservationReminderRepository;
  listActiveTemplateKeys?: () => Promise<string[]>;
};

export type QueueDueRemindersResult = {
  scanned: number;
  scheduled: number;
};

function reminderRecipient(reservation: ReminderReservationCandidate, channel: 'email' | 'whatsapp'): string | null {
  return channel === 'email' ? reservation.email : reservation.whatsappRecipient;
}

function reminderDedupeKey(reservation: ReminderReservationCandidate, template: string, channel: 'email' | 'whatsapp'): string {
  return `reservation:${reservation.id}:${template}${channel === 'whatsapp' ? ':whatsapp' : ''}`;
}

async function enqueueReminder(
  reservation: ReminderReservationCandidate,
  template: typeof reminderDefinitions[number]['template'],
  channel: 'email' | 'whatsapp',
  notifications: NotificationRepository,
): Promise<boolean> {
  const recipient = reminderRecipient(reservation, channel);
  if (!recipient) return false;
  await notifications.enqueue({
    channel,
    template,
    recipient,
    dedupeKey: reminderDedupeKey(reservation, template, channel),
    payload: {
      publicCode: reservation.publicCode,
      reservationDate: reservation.reservationDate,
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      guestCount: reservation.guestCount,
    },
  });
  return true;
}

async function queueReminderDefinition(
  definition: typeof reminderDefinitions[number],
  candidates: ReminderReservationCandidate[],
  dependencies: QueueDueRemindersDependencies,
  now: Date,
  channel: 'email' | 'whatsapp',
  activeTemplateKeys: Set<string> | null,
): Promise<number> {
  if (activeTemplateKeys && !activeTemplateKeys.has(definition.template)) return 0;
  let scheduled = 0;
  for (const reservation of candidates) {
    if (!isReminderDue(reservation, definition.leadHours, now)) continue;
    if (await enqueueReminder(reservation, definition.template, channel, dependencies.notifications)) scheduled += 1;
  }
  return scheduled;
}

export async function queueDueReservationReminders(
  now: Date,
  dependencies: QueueDueRemindersDependencies,
  channel: 'email' | 'whatsapp' = 'email',
): Promise<QueueDueRemindersResult> {
  const candidates = await dependencies.reservations.listUpcoming();
  const activeTemplateKeys = dependencies.listActiveTemplateKeys
    ? new Set(await dependencies.listActiveTemplateKeys())
    : null;
  let scheduled = 0;
  for (const definition of reminderDefinitions) {
    scheduled += await queueReminderDefinition(definition, candidates, dependencies, now, channel, activeTemplateKeys);
  }
  return { scanned: candidates.length, scheduled };
}

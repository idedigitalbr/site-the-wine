import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('..', import.meta.url);
const source = (relativePath) => readFileSync(new URL(relativePath, root), 'utf8');

test('reservation lifecycle queues notification events without sending externally', () => {
  const migration = source('../database/migrations/005_create_notification_outbox.sql');
  const creation = source('src/server/reservations/create-public-reservation.ts');
  const cancellation = source('src/server/reservations/portal.ts');
  const composition = source('src/server/notifications/composition.ts');

  assert.match(migration, /notification_outbox/);
  assert.match(migration, /payload JSON/);
  assert.match(creation, /reservation_confirmation/);
  assert.match(cancellation, /reservation_cancellation/);
  assert.match(composition, /enqueueNotification/);
  assert.doesNotMatch(composition, /fetch\(|RESEND_API_KEY|MERCADOPAGO/i);
});

test('notification delivery remains a mockable outbox transition', () => {
  const domain = source('src/modules/notifications/domain/notification.ts');
  const application = source('src/modules/notifications/application/process-notification.ts');
  const provider = source('src/modules/notifications/demo/mock-email-provider.ts');
  const adminRoute = source('src/app/api/admin/notifications/[id]/simulate/route.ts');

  assert.match(domain, /pending.*processing.*sent.*failed.*cancelled/s);
  assert.match(application, /markProcessing/);
  assert.match(application, /markSent/);
  assert.match(application, /markFailed/);
  assert.match(provider, /MockEmailProvider/);
  assert.match(adminRoute, /simulateNotificationDelivery/);
});

test('admin notifications centralizes email, WhatsApp, templates and SMTP', () => {
  const view = source('src/components/admin/AdminNotificationsView.tsx');
  const page = source('src/app/admin/(protected)/notificacoes/page.tsx');
  const queue = source('src/components/admin/notifications/AdminNotificationQueuePanel.tsx');
  const route = source('src/app/api/admin/notifications/route.ts');
  const system = source('src/components/admin/AdminSystemView.tsx');

  assert.match(view, /Notificações EMAIL/);
  assert.match(view, /Notificações WhatsApp/);
  assert.match(view, /Templates/);
  assert.doesNotMatch(view, /notification-tab-settings|AdminSmtpPanel/);
  assert.match(view, /role="tablist"/);
  assert.match(page, /loadSystemConfiguration/);
  assert.doesNotMatch(page, /listNotifications\(100, '(email|whatsapp)'\)/);
  assert.match(view, /WhatsAppBuilderPanel/);
  assert.match(queue, /channel=\$\{channel\}/);
  assert.match(route, /requestedChannel/);
  assert.match(system, /role="tablist"/);
  assert.match(system, /<SmtpPanel/);
});

test('WhatsApp notifications use the customer phone and a mock provider', () => {
  const composition = source('src/server/notifications/composition.ts');
  const recipient = source('src/modules/notifications/domain/whatsapp-recipient.ts');
  const provider = source('src/modules/notifications/demo/mock-whatsapp-provider.ts');
  const process = source('src/modules/notifications/application/process-notification.ts');
  const reminders = source('src/modules/notifications/application/queue-due-reminders.ts');

  assert.match(composition, /findReservationNotificationContact/);
  assert.match(composition, /channel: 'whatsapp'/);
  assert.match(composition, /:whatsapp/);
  assert.match(recipient, /updateWhatsAppSchema/);
  assert.match(provider, /MockWhatsAppProvider/);
  assert.match(process, /whatsappProvider/);
  assert.match(reminders, /whatsappRecipient/);
});

test('notification templates control event and reminder enqueueing', () => {
  const composition = source('src/server/notifications/composition.ts');
  const reminders = source('src/modules/notifications/application/queue-due-reminders.ts');
  const checkout = source('src/app/api/reservations/[id]/checkout/route.ts');
  const system = source('src/modules/system/infrastructure/mysql-system-repository.ts');

  assert.match(composition, /listActiveSystemEmailTemplateKeys/);
  assert.match(composition, /activeTemplateKeys\.has\(input\.template\)/);
  assert.match(reminders, /listActiveTemplateKeys/);
  assert.match(checkout, /queueReservationConfirmation/);
  assert.match(system, /listActiveEmailTemplateKeys/);
});

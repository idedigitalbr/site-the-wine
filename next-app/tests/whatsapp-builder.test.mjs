import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('WhatsApp builder keeps the fixed document contract and safety limits', () => {
  const source = read('src/modules/notifications/domain/whatsapp-document.ts');
  assert.match(source, /bodyMaxLength: 4096/);
  assert.match(source, /channel: 'whatsapp'/);
  assert.match(source, /providerStatus: 'not_configured'/);
  assert.match(source, /unsupported_media_type/);
});

test('WhatsApp admin routes do not expose a real send endpoint', () => {
  const route = read('src/app/api/admin/notifications/whatsapp/prepare/route.ts');
  assert.match(route, /request_key_conflict/);
  assert.doesNotMatch(route, /sendSmtpMail|WhatsAppProvider/);
});

test('notifications page renders the visual WhatsApp builder instead of the old queue', () => {
  const view = read('src/components/admin/AdminNotificationsView.tsx');
  assert.match(view, /WhatsAppBuilderPanel/);
  assert.doesNotMatch(view, /AdminNotificationQueuePanel channel="whatsapp"/);
});

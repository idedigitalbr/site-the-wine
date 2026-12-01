import type { WhatsAppNotification, WhatsAppProvider } from '../application/ports';

export class MockWhatsAppProvider implements WhatsAppProvider {
  async send(_notification: WhatsAppNotification): Promise<void> {
    return Promise.resolve();
  }
}

import { notificationPreviewValues, notificationVariableKeys } from './notification-variables';

export const emailVariables = notificationVariableKeys;

export type EmailVariable = typeof emailVariables[number];
export type InlineRun = { text: string; bold?: boolean; italic?: boolean; underline?: boolean; href?: string };
export type TextPart = { kind: 'paragraph' | 'heading' | 'bulletList' | 'orderedList'; align: 'left' | 'center' | 'right'; items: InlineRun[][] };
export type EmailBlock =
  | { id: string; type: 'text'; parts: TextPart[] }
  | { id: string; type: 'image'; source: { kind: 'asset'; id: string } | { kind: 'restaurantBanner' }; alt: string }
  | { id: string; type: 'document'; source: { id: string; filename: string }; label: string }
  | { id: string; type: 'button'; label: string; href: string }
  | { id: string; type: 'divider' }
  | { id: string; type: 'spacer'; size: 8 | 16 | 24 | 32 };
export type EmailDocument = { version: 1; blocks: EmailBlock[] };
export type EmailDraft = { name: string; subject: string; document: EmailDocument };

export const previewValues: Record<EmailVariable, string> = {
  ...notificationPreviewValues,
};

export function newBlockId(): string { return `email-block-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function createEmptyEmailDocument(): EmailDocument {
  return { version: 1, blocks: [
    { id: newBlockId(), type: 'image', source: { kind: 'restaurantBanner' }, alt: 'The Wine Experience' },
    { id: newBlockId(), type: 'text', parts: [{ kind: 'paragraph', align: 'left', items: [[{ text: 'Olá, {{customer_name}}!' }], [{ text: 'Sua reserva está confirmada para {{reservation_date}} às {{reservation_time}}.' }]] }] },
    { id: newBlockId(), type: 'button', label: 'Ver minha reserva', href: '{{private_link}}' },
    { id: newBlockId(), type: 'text', parts: [{ kind: 'paragraph', align: 'left', items: [[{ text: 'Código da reserva: {{reservation_code}}' }], [{ text: 'Pessoas: {{guest_count}}' }]] }] },
  ] };
}

export function extractUsedVariables(draft: EmailDraft): EmailVariable[] {
  const source = JSON.stringify(draft);
  return emailVariables.filter((variable) => source.includes(`{{${variable}}}`));
}

export function cloneDocument(document: EmailDocument): EmailDocument { return JSON.parse(JSON.stringify(document)) as EmailDocument; }

export function normalizeLegacyTemplate(template: { name: string; subject: string; body: string }): EmailDraft {
  const storedDocument = template.body.startsWith('__EMAIL_BUILDER_V1__') ? template.body.slice('__EMAIL_BUILDER_V1__'.length) : '';
  if (storedDocument) {
    try {
      const document = JSON.parse(storedDocument) as EmailDocument;
      if (document.version === 1 && Array.isArray(document.blocks)) return { name: template.name, subject: template.subject, document };
    } catch { /* legacy body below */ }
  }
  const paragraphs = template.body.split(/\r?\n+/).map((text) => text.trim()).filter(Boolean);
  return {
    name: template.name,
    subject: template.subject,
    document: { version: 1, blocks: [{ id: newBlockId(), type: 'text', parts: [{ kind: 'paragraph', align: 'left', items: (paragraphs.length ? paragraphs : ['']).map((text) => [{ text }]) }] }] },
  };
}

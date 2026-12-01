import type { WhatsAppDraft, WhatsAppPreparedResult } from '../domain/whatsapp-document';

export type WhatsAppTemplateRecord = { id: string; name: string; description: string; body: string; category: string; document: unknown; updatedAt: string | null };
export interface WhatsAppBuilderRepository {
  listTemplates(): Promise<WhatsAppTemplateRecord[]>;
  getTemplate(id: string): Promise<WhatsAppTemplateRecord | null>;
  saveTemplate(draft: WhatsAppDraft): Promise<WhatsAppTemplateRecord>;
  prepare(draft: WhatsAppDraft, usedVariables: string[], requestKey: string): Promise<{ result: WhatsAppPreparedResult; existing: boolean }>;
}

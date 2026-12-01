import { MysqlWhatsAppBuilderRepository } from '@/modules/notifications/infrastructure/mysql-whatsapp-builder-repository';
import type { WhatsAppDraft } from '@/modules/notifications/domain/whatsapp-document';
import { extractWhatsAppUsedVariables } from '@/modules/notifications/domain/whatsapp-document';
const repository = new MysqlWhatsAppBuilderRepository();
export const listWhatsAppTemplates = () => repository.listTemplates();
export const getWhatsAppTemplate = (id: string) => repository.getTemplate(id);
export const saveWhatsAppTemplate = (draft: WhatsAppDraft) => repository.saveTemplate(draft);
export const prepareWhatsAppNotification = (draft: WhatsAppDraft, requestKey: string) => repository.prepare(draft, extractWhatsAppUsedVariables(draft), requestKey);

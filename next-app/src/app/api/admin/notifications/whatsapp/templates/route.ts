import { parseAdminRequest, json, failure } from '../_shared';
import { saveWhatsAppTemplate, listWhatsAppTemplates } from '@/server/notifications/whatsapp-builder';
import { validateWhatsAppDraft } from '@/modules/notifications/domain/whatsapp-document';
import { hasTrustedOrigin } from '@/server/customer-auth/origin';
import { requireAdminSession } from '@/server/admin/auth';
export async function GET(request: Request) { try { if (!hasTrustedOrigin(request)) return json({ error: 'untrusted_origin' }, 403); await requireAdminSession(); return json(await listWhatsAppTemplates()); } catch (error) { return failure(error); } }
export async function POST(request: Request) { try { const input = validateWhatsAppDraft(await parseAdminRequest(request)); if (!input.valid) return json({ error: 'invalid_input', issues: input.errors }, 400); return json(await saveWhatsAppTemplate(input.draft), 201); } catch (error) { return failure(error); } }

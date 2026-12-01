import { parseAdminRequest, json, failure } from '../_shared';
import { validateWhatsAppDraft } from '@/modules/notifications/domain/whatsapp-document';
export async function POST(request: Request) { try { const input = validateWhatsAppDraft(await parseAdminRequest(request)); if (!input.valid) return json({ error: 'invalid_input', issues: input.errors }, 400); return json({ status: 'provider_not_configured' }); } catch (error) { return failure(error); } }

import { json, failure } from '../../_shared';
import { requireAdminSession } from '@/server/admin/auth';
import { hasTrustedOrigin } from '@/server/customer-auth/origin';
import { getWhatsAppTemplate } from '@/server/notifications/whatsapp-builder';
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) { try { if (!hasTrustedOrigin(request)) return json({ error: 'untrusted_origin' }, 403); await requireAdminSession(); const template = await getWhatsAppTemplate((await context.params).id); return template ? json(template) : json({ error: 'not_found' }, 404); } catch (error) { return failure(error); } }

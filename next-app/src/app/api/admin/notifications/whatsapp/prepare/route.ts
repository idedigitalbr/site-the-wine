import { parseAdminRequest, json, failure } from '../_shared';
import { validateWhatsAppDraft } from '@/modules/notifications/domain/whatsapp-document';
import { prepareWhatsAppNotification } from '@/server/notifications/whatsapp-builder';
function requestKey(payload: unknown): string | null { const key = (payload as { requestKey?: unknown }).requestKey; return typeof key === 'string' && key.trim() ? key.trim().slice(0, 128) : null; }
async function prepare(payload: unknown) { const input = validateWhatsAppDraft(payload); if (!input.valid) return json({ error: 'invalid_input', issues: input.errors }, 400); const key = requestKey(payload); if (!key) return json({ error: 'request_key_required' }, 400); const result = await prepareWhatsAppNotification(input.draft, key); return json(result.result, result.existing ? 200 : 201); }
export async function POST(request: Request) { try { return await prepare(await parseAdminRequest(request)); } catch (error) { if (error instanceof Error && error.message === 'request_key_conflict') return json({ error: 'request_key_conflict' }, 409); return failure(error); } }

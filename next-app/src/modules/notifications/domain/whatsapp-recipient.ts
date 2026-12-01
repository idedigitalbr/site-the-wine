import { updateWhatsAppSchema } from '@/modules/account-settings/domain/account-settings-schema';

export function resolveWhatsAppRecipient(normalizedPhone: string | null, phone: string | null): string | null {
  for (const candidate of [normalizedPhone, phone]) {
    if (!candidate) continue;
    const parsed = updateWhatsAppSchema.safeParse({ phone: candidate });
    if (parsed.success) return `55${parsed.data.phone.normalizedPhone}`;
  }
  return null;
}

export const notificationVariables = [
  { key: 'customer_name', label: 'Nome do cliente', description: 'Nome do cliente', sample: 'João', allowedFields: ['body', 'footer', 'button_label'] },
  { key: 'reservation_code', label: 'Código da reserva', description: 'Código público da reserva', sample: 'TW-DEMO-2026', allowedFields: ['body', 'footer', 'button_label'] },
  { key: 'reservation_date', label: 'Data da reserva', description: 'Data da experiência', sample: '30/10/2026', allowedFields: ['body', 'footer', 'button_label'] },
  { key: 'reservation_time', label: 'Horário da reserva', description: 'Horário da experiência', sample: '20:00', allowedFields: ['body', 'footer', 'button_label'] },
  { key: 'guest_count', label: 'Quantidade de pessoas', description: 'Quantidade de convidados', sample: '4', allowedFields: ['body', 'footer', 'button_label'] },
  { key: 'private_link', label: 'Link privado da reserva', description: 'Link para acompanhar a reserva', sample: 'https://thewineexperience.com.br/minha-reserva/TW-DEMO-2026', allowedFields: ['body', 'footer', 'button_url'] },
] as const;
export const notificationVariableKeys = notificationVariables.map((item) => item.key);
export type NotificationVariable = typeof notificationVariables[number]['key'];
export const notificationPreviewValues: Record<NotificationVariable, string> = Object.fromEntries(notificationVariables.map((item) => [item.key, item.sample])) as Record<NotificationVariable, string>;
const TOKEN = /{{\s*([a-z_]+)\s*}}/g;
export function extractNotificationVariables(value: string): NotificationVariable[] { return [...new Set([...value.matchAll(TOKEN)].map((match) => match[1]).filter((key): key is NotificationVariable => notificationVariableKeys.includes(key as NotificationVariable)))]; }
export function replaceNotificationVariables(value: string, values: Partial<Record<NotificationVariable, string>> = notificationPreviewValues): string { return value.replace(TOKEN, (token, key: string) => values[key as NotificationVariable] ?? token); }

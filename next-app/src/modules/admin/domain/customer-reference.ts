export type CustomerReference = { kind: 'customer'; id: number };

export function parseCustomerReference(raw: string): CustomerReference | null {
  const value = raw.trim();
  const numeric = value.startsWith('customer:') ? value.slice(9) : value;
  if (!/^\d+$/.test(numeric)) return null;
  const id = Number(numeric);
  return Number.isSafeInteger(id) && id > 0 ? { kind: 'customer', id } : null;
}

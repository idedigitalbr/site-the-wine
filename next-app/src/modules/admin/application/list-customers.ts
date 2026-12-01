import type { AdminCustomerPage, AdminCustomerQuery, AdminRepository } from './ports';

export type ListCustomersDependencies = { admin: AdminRepository };

export function listAdminCustomers(
  query: AdminCustomerQuery,
  dependencies: ListCustomersDependencies,
): Promise<AdminCustomerPage> {
  return dependencies.admin.listCustomers(query);
}

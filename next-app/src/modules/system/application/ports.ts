export const smtpSecurityOptions = ['none', 'starttls', 'ssl'] as const;
export type SmtpSecurity = typeof smtpSecurityOptions[number];

export const smtpTestStatuses = ['not_tested', 'success', 'failed'] as const;
export type SmtpTestStatus = typeof smtpTestStatuses[number];

export type SystemSmtpSettings = {
  enabled: boolean;
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  fromEmail: string;
  fromName: string;
  passwordConfigured: boolean;
  lastTestStatus: SmtpTestStatus;
  lastTestedAt: string | null;
};

export type SystemEmailTemplate = {
  id: number;
  key: string;
  name: string;
  description: string;
  subject: string;
  body: string;
  variables: string[];
  active: boolean;
  scope?: 'operational' | 'manual';
  channel?: 'email' | 'whatsapp';
  editorDocument?: unknown | null;
  updatedAt: string | null;
};

export type AdminSystem = {
  smtp: SystemSmtpSettings;
  templates: SystemEmailTemplate[];
  publicReservationEnabled: boolean;
  reservationWhatsappNumber: string;
};

export const defaultReservationWhatsappNumber = '5591984040710';

export type PublicReservationSettings = {
  publicReservationEnabled: boolean;
  reservationWhatsappNumber: string;
};

export type SaveSmtpSettingsInput = {
  enabled: boolean;
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
};

export type UpdateEmailTemplateInput = {
  id: number;
  subject: string;
  body: string;
  active: boolean;
  editorDocument?: unknown | null;
};

export interface SystemRepository {
  getSystem(): Promise<AdminSystem>;
  getPublicReservationSettings(): Promise<PublicReservationSettings>;
  savePublicReservationEnabled(enabled: boolean): Promise<void>;
  saveReservationWhatsappNumber(number: string): Promise<void>;
  saveSmtpSettings(input: SaveSmtpSettingsInput): Promise<void>;
  recordSmtpTest(status: Exclude<SmtpTestStatus, 'not_tested'>): Promise<void>;
  listActiveEmailTemplateKeys(): Promise<string[]>;
  updateEmailTemplate(input: UpdateEmailTemplateInput): Promise<void>;
  restoreEmailTemplate(id: number): Promise<void>;
}

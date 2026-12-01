ALTER TABLE system_email_templates
  ADD COLUMN channel VARCHAR(16) NOT NULL DEFAULT 'email',
  ADD INDEX idx_system_email_templates_channel_active_sort (channel, active, sort_order, id),
  ADD CONSTRAINT chk_system_email_templates_channel CHECK (channel IN ('email', 'whatsapp'));

CREATE TABLE notification_message_drafts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  channel VARCHAR(16) NOT NULL DEFAULT 'whatsapp',
  name VARCHAR(120) NOT NULL,
  document JSON NOT NULL,
  used_variables JSON NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'prepared',
  request_key VARCHAR(128) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_notification_message_drafts_request_key (request_key),
  KEY idx_notification_message_drafts_channel_created (channel, created_at),
  CONSTRAINT chk_notification_message_drafts_channel CHECK (channel = 'whatsapp'),
  CONSTRAINT chk_notification_message_drafts_status CHECK (status = 'prepared')
);

UPDATE system_email_templates SET channel = 'email' WHERE channel IS NULL OR channel = '';

ALTER TABLE system_email_templates
  ADD COLUMN editor_document JSON NULL AFTER body,
  ADD COLUMN template_scope VARCHAR(16) NOT NULL DEFAULT 'operational' AFTER active;

INSERT INTO system_email_templates
  (template_key, name, description, subject, body, editor_document, default_subject, default_body, variables, active, template_scope, sort_order)
VALUES
  ('manual_email', 'Mensagem manual', 'Modelo criado no construtor visual de e-mail.', 'Sua mensagem do The Wine', '', NULL, 'Sua mensagem do The Wine', '', JSON_ARRAY(), 1, 'manual', 0)
ON DUPLICATE KEY UPDATE template_scope = 'manual';

CREATE TABLE IF NOT EXISTS notification_email_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  template_id BIGINT UNSIGNED NULL,
  name VARCHAR(160) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  editor_document JSON NOT NULL,
  used_variables JSON NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'prepared',
  prepared_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY notification_email_messages_status_idx (status),
  CONSTRAINT notification_email_messages_status_chk CHECK (status IN ('prepared', 'sending', 'sent', 'failed', 'cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_email_assets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  filename VARCHAR(160) NOT NULL,
  mime_type VARCHAR(64) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  width SMALLINT UNSIGNED NULL,
  height SMALLINT UNSIGNED NULL,
  blob_data MEDIUMBLOB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT notification_email_assets_mime_chk CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT notification_email_assets_size_chk CHECK (byte_size BETWEEN 1 AND 2097152)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_email_delivery_content (
  message_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  recipient_email VARCHAR(254) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  html_body MEDIUMTEXT NOT NULL,
  text_body MEDIUMTEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  sent_at DATETIME NULL,
  last_error VARCHAR(500) NULL,
  PRIMARY KEY (message_id, customer_id),
  KEY notification_email_delivery_status_idx (status),
  CONSTRAINT notification_email_delivery_message_fk FOREIGN KEY (message_id) REFERENCES notification_email_messages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

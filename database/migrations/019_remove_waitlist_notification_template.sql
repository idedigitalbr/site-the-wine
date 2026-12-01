-- The waitlist notification is not part of the current notification workflow.
-- Remove the editable template and prevent queued legacy work from being sent.

UPDATE notification_outbox
SET status = 'cancelled',
    last_error = 'Modelo de lista de espera removido.'
WHERE template = 'waitlist_available'
  AND status IN ('pending', 'processing');

DELETE FROM system_email_templates
WHERE template_key = 'waitlist_available';

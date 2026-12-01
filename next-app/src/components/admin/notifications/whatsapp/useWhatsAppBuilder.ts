import { useMemo, useRef, useState } from 'react';
import { createInitialWhatsAppDraft, extractWhatsAppUsedVariables, newWhatsAppButtonId, type WhatsAppButton, type WhatsAppDraft, type WhatsAppHeader } from '@/modules/notifications/domain/whatsapp-document';
import { notificationVariables } from '@/modules/notifications/domain/notification-variables';
export function useWhatsAppBuilder() {
  const [draft, setDraft] = useState<WhatsAppDraft>(createInitialWhatsAppDraft);
  const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false); const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile');
  const fieldRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null); const [field, setField] = useState<'body' | 'footer' | 'button'>('body'); const [buttonId, setButtonId] = useState<string | null>(draft.document.buttons[0]?.id ?? null);
  const update = (next: Partial<WhatsAppDraft['document']>) => setDraft((current) => ({ ...current, document: { ...current.document, ...next } }));
  const insertVariable = (key: string) => { const target = fieldRef.current; const token = `{{${key}}}`; if (field === 'button') { update({ buttons: draft.document.buttons.map((button) => button.id === buttonId ? { ...button, label: `${button.label}${token}` } : button) }); return; } const value = field === 'body' ? draft.document.body : draft.document.footer ?? ''; const start = target?.selectionStart ?? value.length; const end = target?.selectionEnd ?? value.length; const next = `${value.slice(0, start)}${token}${value.slice(end)}`; update({ [field]: next }); requestAnimationFrame(() => { target?.focus(); target?.setSelectionRange(start + token.length, start + token.length); }); };
  const updateButton = (id: string, next: Partial<WhatsAppButton>) => update({ buttons: draft.document.buttons.map((button) => button.id === id ? { ...button, ...next } as WhatsAppButton : button) });
  const addButton = () => { if (draft.document.buttons.length >= 3) return; const button = { id: newWhatsAppButtonId(), type: 'quick_reply', label: 'Nova opção' } as WhatsAppButton; update({ buttons: [...draft.document.buttons, button] }); setButtonId(button.id); };
  const usedVariables = useMemo(() => extractWhatsAppUsedVariables(draft), [draft]);
  return { draft, setDraft, update, status, setStatus, busy, setBusy, previewMode, setPreviewMode, fieldRef, field, setField, buttonId, setButtonId, insertVariable, updateButton, addButton, usedVariables, variables: notificationVariables };
}

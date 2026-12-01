'use client';

import { Bell, Check, Clock3, LoaderCircle, Mail, Play, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { NotificationOutboxEntry } from '@/modules/notifications/application/ports';
import { WhatsAppIcon } from '@/components/icons/SocialIcons';

type QueueChannel = 'email' | 'whatsapp';

const statusLabels: Record<NotificationOutboxEntry['status'], string> = {
  pending: 'Pendente', processing: 'Processando', sent: 'Simulado como enviado', failed: 'Falhou', cancelled: 'Cancelado',
};

const templateLabels: Record<string, string> = {
  reservation_confirmation: 'Confirmação de reserva', reservation_payment_pending: 'Reserva aguardando pagamento',
  reservation_reminder_24h: 'Lembrete de 24 horas', reservation_reminder_3h: 'Lembrete de 3 horas',
  reservation_cancellation: 'Cancelamento de reserva',
};

function templateLabel(template: NotificationOutboxEntry['template']): string {
  return templateLabels[template] ?? 'Modelo removido';
}

function statusClass(status: NotificationOutboxEntry['status']): string {
  if (status === 'sent') return 'border-status-success/30 bg-status-success/10 text-status-success';
  if (status === 'failed') return 'border-status-danger/30 bg-status-danger/10 text-status-danger';
  if (status === 'processing') return 'border-status-warning/30 bg-status-warning/10 text-status-warning';
  return 'border-border bg-surface-muted text-muted';
}

function StatusIcon({ status }: { status: NotificationOutboxEntry['status'] }) {
  if (status === 'sent') return <Check aria-hidden="true" size={16} />;
  if (status === 'failed') return <XCircle aria-hidden="true" size={16} />;
  if (status === 'processing') return <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />;
  return <Clock3 aria-hidden="true" size={16} />;
}

function NotificationStatus({ notification }: { notification: NotificationOutboxEntry }) {
  return <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(notification.status)}`}><StatusIcon status={notification.status} /> {statusLabels[notification.status]}</span>;
}

function NotificationAction({ notification, onSimulate, disabled }: { notification: NotificationOutboxEntry; onSimulate: (id: number) => void; disabled: boolean }) {
  if (notification.status !== 'pending' && notification.status !== 'failed') return null;
  return <button type="button" onClick={() => onSimulate(notification.id)} disabled={disabled} className="admin-secondary-button mt-3 disabled:opacity-60"><RotateCcw aria-hidden="true" size={14} /> Simular envio</button>;
}

export function AdminNotificationQueuePanel({ channel, initialNotifications }: { channel: QueueChannel; initialNotifications: NotificationOutboxEntry[] }) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [isLoading, setIsLoading] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [runMessage, setRunMessage] = useState('');
  const isEmail = channel === 'email';

  const refresh = async () => {
    setIsLoading(true); setError('');
    try {
      const response = await fetch(`/api/admin/notifications?channel=${channel}`);
      if (!response.ok) throw new Error('refresh_failed');
      setNotifications((await response.json()).notifications as NotificationOutboxEntry[]);
    } catch { setError(`Não foi possível atualizar a fila de ${isEmail ? 'e-mail' : 'WhatsApp'}.`); }
    finally { setIsLoading(false); }
  };

  const simulate = async (id: number) => {
    setActiveId(id); setError('');
    try {
      const response = await fetch(`/api/admin/notifications/${id}/simulate`, { method: 'POST' });
      if (!response.ok) throw new Error('simulate_failed');
      await refresh();
    } catch { setError('Não foi possível simular o envio desta notificação.'); }
    finally { setActiveId(null); }
  };

  const runReminders = async () => {
    setIsRunning(true); setError(''); setRunMessage('');
    try {
      const response = await fetch(`/api/admin/notifications/reminders?channel=${channel}`, { method: 'POST' });
      if (!response.ok) throw new Error('reminder_cycle_failed');
      const result = await response.json() as { scanned: number; scheduled: number };
      setRunMessage(`Ciclo concluído: ${result.scheduled} lembrete(s) enfileirado(s) de ${result.scanned} reserva(s) analisada(s).`);
      await refresh();
    } catch { setError('Não foi possível executar o ciclo de lembretes.'); }
    finally { setIsRunning(false); }
  };

  const Icon = isEmail ? Mail : WhatsAppIcon;
  return <section className="mt-8" aria-labelledby={`${channel}-queue-title`}>
    <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-md)] border border-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
      <div className="flex items-center gap-3"><span className="rounded-full bg-primary/10 p-2 text-primary"><Icon aria-hidden="true" size={20} /></span><div><h2 id={`${channel}-queue-title`} className="font-display text-2xl text-foreground">Notificações {isEmail ? 'EMAIL' : 'WhatsApp'}</h2><p className="mt-1 text-xs text-muted">Eventos recentes de reserva e lembretes.</p></div><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{notifications.length}</span></div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void runReminders()} disabled={isRunning} className="admin-primary-button">{isRunning ? <LoaderCircle aria-hidden="true" className="animate-spin" size={16} /> : <Play aria-hidden="true" size={16} />} Executar lembretes</button><button type="button" onClick={() => void refresh()} disabled={isLoading} className="admin-secondary-button">{isLoading ? <LoaderCircle aria-hidden="true" className="animate-spin" size={16} /> : <RefreshCw aria-hidden="true" size={16} />} Atualizar fila</button></div>
    </div>
    <div className="mt-4 flex items-start gap-3 rounded-[var(--radius-md)] border border-primary/30 bg-primary/5 p-4 text-sm text-foreground"><Bell aria-hidden="true" className="mt-0.5 shrink-0 text-primary" size={18} /><p><strong>Modo demonstrativo.</strong> As notificações ficam registradas na outbox e “Simular envio” apenas altera o estado local. Nenhum serviço externo é chamado.</p></div>
    {error && <p role="alert" className="mt-4 rounded-[var(--radius-sm)] border border-status-danger/30 bg-status-danger/10 p-3 text-sm text-status-danger">{error}</p>}
    {runMessage && <p role="status" className="mt-4 rounded-[var(--radius-sm)] border border-status-success/30 bg-status-success/10 p-3 text-sm text-status-success">{runMessage}</p>}
    <div className="mt-5 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface shadow-sm">
      {notifications.length === 0 ? <p className="px-6 py-14 text-center text-sm text-muted">Nenhuma notificação registrada ainda.</p> : <>
        <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[900px] text-left"><thead className="bg-surface-muted text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3 font-semibold">ID / agenda</th><th className="px-4 py-3 font-semibold">Evento</th><th className="px-4 py-3 font-semibold">Destinatário</th><th className="px-4 py-3 font-semibold">Status / ação</th></tr></thead><tbody>{notifications.map((notification) => <tr key={notification.id} className="border-b border-border align-top last:border-0"><td className="px-4 py-4"><span className="font-semibold text-foreground">#{notification.id}</span><span className="mt-1 block text-xs text-muted">{notification.scheduledAt}</span></td><td className="px-4 py-4"><span className="font-medium text-foreground">{templateLabel(notification.template)}</span><span className="mt-1 block text-xs text-muted">{notification.channel}</span></td><td className="px-4 py-4"><span className="block max-w-64 truncate text-sm text-foreground">{notification.recipient}</span><span className="mt-1 block text-xs text-muted">{notification.attempts} tentativa(s)</span></td><td className="px-4 py-4"><NotificationStatus notification={notification} />{notification.lastError && <span className="mt-2 block max-w-64 text-xs text-status-danger">{notification.lastError}</span>}<NotificationAction notification={notification} onSimulate={(id) => void simulate(id)} disabled={activeId !== null} /></td></tr>)}</tbody></table></div>
        <div className="divide-y divide-border lg:hidden">{notifications.map((notification) => <article key={notification.id} className="space-y-3 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-foreground">#{notification.id}</p><p className="text-xs text-muted">{notification.scheduledAt}</p></div><NotificationStatus notification={notification} /></div><p className="text-sm font-medium text-foreground">{templateLabel(notification.template)}</p><p className="text-sm text-foreground">{notification.recipient}</p><p className="text-xs text-muted">{notification.attempts} tentativa(s) · {notification.channel}</p>{notification.lastError && <p className="text-xs text-status-danger">{notification.lastError}</p>}<NotificationAction notification={notification} onSimulate={(id) => void simulate(id)} disabled={activeId !== null} /></article>)}</div>
      </>}
    </div>
  </section>;
}

'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AdminCustomerProfile } from '@/modules/admin/application/ports';
import { AdminCustomerProfileView } from './AdminCustomerProfileView';

export function AdminCustomerProfileModal({ reference, onClose }: { reference: string | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const sequence = useRef(0);
  const [profile, setProfile] = useState<AdminCustomerProfile | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'not_found'>('idle');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!reference) { if (dialog?.open) dialog.close(); setProfile(null); setStatus('idle'); return; }
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog?.open) dialog?.showModal();
    const requestId = ++sequence.current;
    const controller = new AbortController();
    setStatus('loading'); setProfile(null);
    fetch(`/api/admin/customers/${encodeURIComponent(reference)}`, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
      .then(async (response) => { if (requestId !== sequence.current) return; if (response.status === 404) { setStatus('not_found'); return; } if (!response.ok) throw new Error('profile_failed'); setProfile(await response.json() as AdminCustomerProfile); setStatus('idle'); })
      .catch((error: unknown) => { if (controller.signal.aborted || requestId !== sequence.current) return; setStatus(error instanceof Error ? 'error' : 'error'); });
    return () => controller.abort();
  }, [reference, retry]);

  function close() { sequence.current += 1; onClose(); openerRef.current?.focus(); }
  return <dialog ref={dialogRef} className="m-auto max-h-[calc(100dvh-32px)] w-[min(960px,calc(100vw-32px))] max-w-none overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/45" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
    <div className="flex max-h-[calc(100dvh-32px)] flex-col"><div className="flex items-center justify-between border-b border-border px-5 py-3"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Detalhes do cliente</span><button type="button" onClick={close} className="rounded-full p-2 text-muted hover:bg-surface-muted hover:text-foreground" aria-label="Fechar perfil"><X size={18} /></button></div><div className="min-h-0 overflow-y-auto">{status === 'loading' && <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted"><LoaderCircle className="animate-spin" size={20} />Carregando dados protegidos…</div>}{status === 'error' && <div className="space-y-3 p-8 text-center"><p className="text-sm text-status-danger">Não foi possível carregar este perfil.</p><button type="button" className="admin-primary-button" onClick={() => setRetry((value) => value + 1)}>Tentar novamente</button></div>}{status === 'not_found' && <div className="p-8 text-center text-sm text-muted">Cliente não encontrado ou não está mais disponível.</div>}{status === 'idle' && profile && <AdminCustomerProfileView profile={profile} />}</div></div>
  </dialog>;
}

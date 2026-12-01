'use client';

import { FileText, Mail } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import type { AdminSystem } from '@/modules/system/application/ports';
import { AdminEmailTemplatesPanel } from './notifications/AdminEmailTemplatesPanel';
import { EmailBuilderPanel } from './notifications/EmailBuilderPanel';
import { WhatsAppIcon } from '@/components/icons/SocialIcons';
import { WhatsAppBuilderPanel } from './notifications/whatsapp/WhatsAppBuilderPanel';

type NotificationTab = 'email' | 'whatsapp' | 'templates';
const tabs = [
  { id: 'email', label: 'Notificações EMAIL', icon: Mail },
  { id: 'whatsapp', label: 'Notificações WhatsApp', icon: WhatsAppIcon },
  { id: 'templates', label: 'Templates', icon: FileText },
] as const;

export function AdminNotificationsView({ initialSystem }: {
  initialSystem: AdminSystem;
}) {
  const [activeTab, setActiveTab] = useState<NotificationTab>('email');
  const [system, setSystem] = useState(initialSystem);

  const refreshSystem = async () => {
    const response = await fetch('/api/admin/system');
    if (response.ok) setSystem(await response.json() as AdminSystem);
  };

  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const next = tabs[nextIndex];
    setActiveTab(next.id);
    document.getElementById(`notification-tab-${next.id}`)?.focus();
  };

  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Comunicação</p>
      <h1 className="mt-2 font-display text-4xl text-foreground">Notificações</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Gerencie as notificações, os templates e as configurações de comunicação.</p>
    </header>
    <div className="mt-8 flex flex-wrap gap-2 border-b border-border" role="tablist" aria-label="Configurações de notificações">
      {tabs.map(({ id, label, icon: Icon }, index) => <button key={id} id={`notification-tab-${id}`} type="button" role="tab" aria-label={id === 'templates' ? `Templates ${system.templates.length}` : label} aria-selected={activeTab === id} aria-controls={`notification-panel-${id}`} tabIndex={activeTab === id ? 0 : -1} onClick={() => setActiveTab(id)} onKeyDown={(event) => moveTab(event, index)} className={`border-b-2 px-3 py-3 text-sm font-semibold ${activeTab === id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-foreground'}`}><Icon aria-hidden="true" className="mr-2 inline-block h-4 w-4 shrink-0 align-[-0.125em]" width={16} height={16} />{label}{id === 'templates' && <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs">{system.templates.length}</span>}</button>)}
    </div>
    <div id="notification-panel-email" role="tabpanel" aria-labelledby="notification-tab-email" hidden={activeTab !== 'email'}><EmailBuilderPanel templates={system.templates} onSaved={refreshSystem} /></div>
    <div id="notification-panel-whatsapp" role="tabpanel" aria-labelledby="notification-tab-whatsapp" hidden={activeTab !== 'whatsapp'}><WhatsAppBuilderPanel /></div>
    <div id="notification-panel-templates" role="tabpanel" aria-labelledby="notification-tab-templates" hidden={activeTab !== 'templates'}><AdminEmailTemplatesPanel templates={system.templates} onSaved={refreshSystem} /></div>
  </div>;
}

import {
  CalendarDays,
  ClipboardList,
  Mail,
  LayoutDashboard,
  Map,
  Server,
  Settings2,
  UsersRound,
  Wine,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminLogoutButton } from './AdminLogoutButton';

const navigation = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/reservas', label: 'Reservas', icon: ClipboardList },
  { href: '/admin/clientes', label: 'Clientes', icon: UsersRound },
  { href: '/admin/salao', label: 'Mapa do salão', icon: Map },
  { href: '/admin/configuracao', label: 'Configuração', icon: Settings2 },
  { href: '/admin/notificacoes', label: 'Notificações', icon: Mail },
  { href: '/admin/sistema', label: 'Sistema', icon: Server },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="reservation-admin-theme min-h-screen bg-background font-sans text-foreground lg:flex">
      {/* Mantém o espaço ocupado pelo trilho quando a navegação está sobreposta. */}
      <div className="admin-sidebar-spacer hidden shrink-0 lg:block" aria-hidden="true" />
      <div className="admin-sidebar-backdrop hidden lg:block" aria-hidden="true" />
      <aside className="admin-sidebar flex w-full shrink-0 flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)] lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-[4.5rem] lg:min-h-screen lg:overflow-y-auto">
        <div className="admin-sidebar-brand flex items-center justify-between border-b border-white/10 px-5 py-5 lg:px-3 lg:py-5">
          <Link href="/admin" className="admin-sidebar-brand-link flex min-w-0 items-center gap-3 text-[var(--sidebar-accent)]">
            <Image
              src="/assets/Logos/logo_the_wine_branco_dourado_transparente.webp"
              alt="The Wine"
              width={190}
              height={62}
              priority
              className="admin-sidebar-logo-expanded h-auto w-[9.75rem] object-contain lg:w-[10.75rem]"
            />
            <Wine aria-hidden="true" className="admin-sidebar-logo-collapsed shrink-0 text-[var(--sidebar-accent)]" size={28} strokeWidth={1.7} />
          </Link>
          <span className="admin-sidebar-label hidden text-[10px] uppercase tracking-[0.22em] text-[var(--sidebar-muted)] lg:mt-2 lg:block">Operations</span>
        </div>
        <nav aria-label="Administração" className="flex gap-1 overflow-x-auto px-3 py-3 lg:block lg:space-y-1 lg:px-3 lg:py-8">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} title={label} className="admin-sidebar-link inline-flex items-center gap-3 whitespace-nowrap rounded-[var(--radius-sm)] px-3 py-2.5 text-sm text-[var(--sidebar-muted)] transition hover:bg-white/10 hover:text-white lg:flex">
              <Icon aria-hidden="true" className="admin-sidebar-nav-icon" size={20} strokeWidth={1.7} />
              <span className="admin-sidebar-label">{label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-white/10 p-5 lg:block">
          <Link href="/" title="Ver site público" className="admin-sidebar-link mb-4 flex items-center gap-2 text-xs text-[var(--sidebar-muted)] transition hover:text-white">
            <CalendarDays aria-hidden="true" className="admin-sidebar-footer-icon" size={18} /> <span className="admin-sidebar-label">Ver site público</span>
          </Link>
          <AdminLogoutButton />
        </div>
        <div className="flex items-center justify-end px-5 pb-3 lg:hidden">
          <AdminLogoutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

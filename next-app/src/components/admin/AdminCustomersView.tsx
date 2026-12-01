'use client';
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

import { ChevronDown, ChevronLeft, ChevronRight, Filter, LoaderCircle, RefreshCw, Search, UserRound, UsersRound, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { AdminCustomerPage, AdminCustomerQuery } from '@/modules/admin/application/ports';
import { AdminCustomerProfileModal } from './AdminCustomerProfileModal';

type Props = { initialPage: AdminCustomerPage; initialQuery: AdminCustomerQuery };

function formatDate(date: string | null): string { return date ? date.split('-').reverse().join('/') : 'Ainda não visitou'; }
function number(value: number): string { return new Intl.NumberFormat('pt-BR').format(value); }
function readQuery(): AdminCustomerQuery { const params = new URLSearchParams(window.location.search); const sort = params.get('sort'); const page = Number(params.get('page') ?? 1); return { search: params.get('search') ?? '', page: Number.isSafeInteger(page) && page > 0 ? page : 1, sort: sort === 'reservation_desc' || sort === 'reservation_asc' ? sort : 'name_asc' }; }

function CustomerSearchForm({ value, isLoading, onChange, onSubmit }: { value: string; isLoading: boolean; onChange: (value: string) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="admin-customers-search-form" aria-busy={isLoading}>
    <label className="sr-only" htmlFor="customer-search">Buscar cliente</label>
    <div className="admin-search-control">
      <Search aria-hidden="true" size={17} className="admin-search-icon" />
      <input id="customer-search" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Buscar por nome, telefone ou e-mail" className="admin-input admin-search-input" maxLength={80} />
    </div>
    <button type="submit" disabled={isLoading} className="admin-primary-button admin-search-button">
      {isLoading ? <LoaderCircle aria-label="Buscando" className="animate-spin" size={16} /> : <RefreshCw aria-hidden="true" size={16} />}
      <span>{isLoading ? 'Buscando' : 'Buscar'}</span>
    </button>
  </form>;
}

function sortLabel(sort: AdminCustomerQuery['sort']): string {
  if (sort === 'reservation_desc') return 'Reserva mais recente';
  if (sort === 'reservation_asc') return 'Reserva mais antiga';
  return 'Nome A→Z';
}

function CustomerSortMenu({ value, open, onToggle, onChange }: { value: AdminCustomerQuery['sort']; open: boolean; onToggle: () => void; onChange: (value: AdminCustomerQuery['sort']) => void }) {
  const options: Array<{ value: AdminCustomerQuery['sort']; label: string }> = [
    { value: 'name_asc', label: 'Nome A→Z' },
    { value: 'reservation_desc', label: 'Reserva mais recente' },
    { value: 'reservation_asc', label: 'Reserva mais antiga' },
  ];

  return <div className="admin-sort-menu">
    <button type="button" className="admin-sort-trigger" aria-expanded={open} aria-haspopup="listbox" onClick={onToggle}>
      <span>Ordenar por</span>
      <ChevronDown aria-hidden="true" size={16} className={open ? 'rotate-180' : undefined} />
    </button>
    {open && <div className="admin-sort-menu-panel" role="listbox" aria-label="Ordenar clientes">
      {options.map((option) => <button key={option.value} type="button" role="option" aria-selected={value === option.value} className={`admin-sort-menu-option${value === option.value ? ' is-selected' : ''}`} onClick={() => onChange(option.value)}>
        <span>{option.label}</span>
        {value === option.value && <span className="admin-sort-menu-check" aria-hidden="true">✓</span>}
      </button>)}
    </div>}
  </div>;
}

function CustomerFilterToolbar({ search, isLoading, onSearchChange, onSearchSubmit, sort, sortMenuOpen, onToggleSort, onChangeSort, onResetSort }: {
  search: string;
  isLoading: boolean;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  sort: AdminCustomerQuery['sort'];
  sortMenuOpen: boolean;
  onToggleSort: () => void;
  onChangeSort: (value: AdminCustomerQuery['sort']) => void;
  onResetSort: () => void;
}) {
  return <section className="admin-filter-toolbar" aria-label="Filtros de clientes">
    <div className="admin-filter-toolbar-row">
      <CustomerSearchForm value={search} isLoading={isLoading} onChange={onSearchChange} onSubmit={onSearchSubmit} />
      <button type="button" className="admin-filter-button" aria-expanded={sortMenuOpen} aria-haspopup="listbox" onClick={onToggleSort}>
        <Filter aria-hidden="true" size={16} />
        <span>Filtros</span>
        <span className="admin-filter-count" aria-label="1 filtro ativo">1</span>
      </button>
    </div>
    <div className="admin-filter-toolbar-meta">
      <button type="button" className="admin-active-filter" onClick={onResetSort} aria-label={`Remover ordenação ${sortLabel(sort)}`}>
        <span>{sortLabel(sort)}</span>
        <X aria-hidden="true" size={14} />
      </button>
      <span className="admin-filter-divider" aria-hidden="true" />
      <CustomerSortMenu value={sort} open={sortMenuOpen} onToggle={onToggleSort} onChange={onChangeSort} />
    </div>
  </section>;
}

function replaceUrl(next: AdminCustomerQuery, nextProfile?: string | null) {
  const params = new URLSearchParams();
  if (next.search) params.set('search', next.search);
  if (next.page > 1) params.set('page', String(next.page));
  if (next.sort !== 'name_asc') params.set('sort', next.sort);
  if (nextProfile) params.set('profile', nextProfile);
  window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
}

function CustomerPagination({ page, pages, isLoading, onGoTo }: { page: AdminCustomerPage; pages: number[]; isLoading: boolean; onGoTo: (pageNumber: number) => void }) {
  if (page.totalPages <= 1) return null;
  return <nav aria-label="Paginação de clientes" className="flex items-center gap-1"><button type="button" disabled={isLoading || page.page <= 1} onClick={() => onGoTo(page.page - 1)} className="rounded border border-border p-2 disabled:opacity-40" aria-label="Página anterior"><ChevronLeft size={16} /></button>{pages[0] > 1 && <><button type="button" onClick={() => onGoTo(1)} className="rounded border border-border px-3 py-2">1</button><span>…</span></>}{pages.map((item) => <button key={item} type="button" aria-current={item === page.page ? 'page' : undefined} onClick={() => onGoTo(item)} className={`rounded border px-3 py-2 ${item === page.page ? 'border-primary bg-primary text-white' : 'border-border'}`}>{item}</button>)}{pages[pages.length - 1] < page.totalPages && <><span>…</span><button type="button" onClick={() => onGoTo(page.totalPages)} className="rounded border border-border px-3 py-2">{page.totalPages}</button></>}<button type="button" disabled={isLoading || page.page >= page.totalPages} onClick={() => onGoTo(page.page + 1)} className="rounded border border-border p-2 disabled:opacity-40" aria-label="Próxima página"><ChevronRight size={16} /></button></nav>;
}

/** Até cinco números de página centrados na página atual. */
function visiblePageNumbers(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  return Array.from({ length: 5 }, (_, index) => start + index);
}

export function AdminCustomersView({ initialPage, initialQuery }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [draftSearch, setDraftSearch] = useState(initialQuery.search);
  const [page, setPage] = useState(initialPage);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<string | null>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const load = async (next: AdminCustomerQuery, nextProfile: string | null = profile) => { setIsLoading(true); setError(''); try { const params = new URLSearchParams({ page: String(next.page), sort: next.sort }); if (next.search) params.set('search', next.search); const response = await fetch(`/api/admin/customers?${params}`, { credentials: 'same-origin', cache: 'no-store' }); if (!response.ok) throw new Error('customers_failed'); const body = await response.json() as AdminCustomerPage; setPage(body); setQuery({ ...next, page: body.page }); replaceUrl({ ...next, page: body.page }, nextProfile); } catch { setError('Não foi possível atualizar a lista de clientes.'); } finally { setIsLoading(false); } };
  useEffect(() => { const sync = () => { const next = readQuery(); setDraftSearch(next.search); setQuery(next); void load(next, null); setProfile(new URLSearchParams(window.location.search).get('profile')); }; window.addEventListener('popstate', sync); const profileFromUrl = new URLSearchParams(window.location.search).get('profile'); if (profileFromUrl) setProfile(profileFromUrl); return () => window.removeEventListener('popstate', sync); }, []);
  const pages = useMemo(() => visiblePageNumbers(page.page, page.totalPages), [page.page, page.totalPages]);
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void load({ ...query, search: draftSearch.trim(), page: 1 }); };
  const closeProfile = () => { setProfile(null); replaceUrl(query, null); };

  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
    <header className="admin-customers-heading">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Relacionamento</p>
        <h1 className="mt-2 font-display text-4xl text-foreground">Clientes</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Consulte contas, histórico de reservas e atendimento em um só lugar.</p>
      </div>
    </header>

    <CustomerFilterToolbar search={draftSearch} isLoading={isLoading} onSearchChange={setDraftSearch} onSearchSubmit={submit} sort={query.sort} sortMenuOpen={sortMenuOpen} onToggleSort={() => setSortMenuOpen((open) => !open)} onChangeSort={(sort) => { setSortMenuOpen(false); void load({ ...query, sort, page: 1 }); }} onResetSort={() => { setSortMenuOpen(false); if (query.sort !== 'name_asc') void load({ ...query, sort: 'name_asc', page: 1 }); }} />

    {error && <p role="alert" className="mt-5 rounded-[var(--radius-sm)] border border-status-danger/30 bg-status-danger/10 p-3 text-sm text-status-danger">{error}</p>}
    <section className="mt-8 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface shadow-sm" aria-labelledby="customers-title"><div className="flex items-center justify-between border-b border-border px-4 py-4 sm:px-6"><div className="flex items-center gap-3"><UsersRound aria-hidden="true" className="text-primary" size={20} /><div><h2 id="customers-title" className="font-display text-2xl text-foreground">Base de clientes</h2><p className="mt-1 text-xs text-muted">{page.total === 0 ? 'Nenhum cliente encontrado.' : `${number(page.total)} registros · 50 por página`}</p></div></div><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{number(page.total)}</span></div>{page.items.length === 0 ? <div className="px-6 py-14 text-center"><UserRound aria-hidden="true" className="mx-auto text-primary" size={28} /><p className="mt-3 text-sm text-muted">Nenhum cliente encontrado para esta busca.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left"><thead className="bg-surface-muted text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3 font-semibold">Cliente</th><th className="px-4 py-3 font-semibold">Última reserva</th><th className="px-4 py-3 font-semibold">Reservas</th><th className="px-4 py-3 font-semibold">Covers</th><th className="px-4 py-3 font-semibold">Indicadores</th><th className="px-4 py-3 font-semibold"><span className="sr-only">Ação</span></th></tr></thead><tbody>{page.items.map((customer) => <tr key={customer.key} className="border-b border-border align-top last:border-0"><td className="px-4 py-4"><button type="button" onClick={() => { setProfile(customer.key); replaceUrl(query, customer.key); }} className="text-left font-semibold text-foreground hover:text-primary hover:underline">{customer.name}</button><span className="mt-1 block text-xs text-muted">{customer.phone ?? 'Telefone não informado'}</span><span className="block max-w-56 truncate text-xs text-muted">{customer.email ?? 'E-mail não informado'}</span><span className="mt-2 inline-flex rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">Conta vinculada</span></td><td className="px-4 py-4 text-sm text-foreground">{formatDate(customer.lastReservationDate)}<span className="mt-1 block text-xs text-muted">Primeira: {formatDate(customer.firstReservationDate)}</span></td><td className="px-4 py-4 text-sm text-foreground"><strong>{number(customer.reservationCount)}</strong><span className="mt-1 block text-xs text-muted">{number(customer.completedReservations)} concluídas</span></td><td className="px-4 py-4 text-sm text-foreground">{number(customer.totalCovers)}</td><td className="px-4 py-4 text-xs text-muted">{customer.noShowCount > 0 && <span className="block text-status-danger">{number(customer.noShowCount)} não compareceu</span>}{customer.marketingConsent ? <span className="block text-status-success">Marketing autorizado</span> : <span className="block">Sem marketing</span>}</td><td className="px-4 py-4 text-right"><button type="button" onClick={() => { setProfile(customer.key); replaceUrl(query, customer.key); }} className="inline-flex items-center rounded-[var(--radius-sm)] border border-border px-3 py-2 text-xs font-semibold text-foreground hover:border-primary hover:text-primary">Ver perfil</button></td></tr>)}</tbody></table></div>}<div className="flex flex-col gap-3 border-t border-border px-4 py-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between"><span>{page.total === 0 ? '0 registros' : `${(page.page - 1) * page.pageSize + 1}–${Math.min(page.page * page.pageSize, page.total)} de ${number(page.total)} clientes`}</span><CustomerPagination page={page} pages={pages} isLoading={isLoading} onGoTo={(target) => void load({ ...query, page: target })} /></div></section>
    <AdminCustomerProfileModal reference={profile} onClose={closeProfile} />
  </div>;
}

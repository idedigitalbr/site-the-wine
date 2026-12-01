/* eslint-disable @next/next/no-img-element */
'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Copy, Eye, FileText, Image as ImageIcon, Link2, LoaderCircle, Minus, MoveDown, MoveUp, Save, Send, Space, Trash2, Type, Upload } from 'lucide-react';
import type { SystemEmailTemplate } from '@/modules/system/application/ports';
import { createEmptyEmailDocument, extractUsedVariables, newBlockId, normalizeLegacyTemplate, previewValues, type EmailBlock, type EmailDraft } from '@/modules/notifications/domain/email-document';
import { notificationVariables } from '@/modules/notifications/domain/notification-variables';
import { renderEmailDocument } from '@/modules/notifications/domain/email-renderer';

type Props = { templates: SystemEmailTemplate[]; onSaved: () => Promise<void> };
function freshDraft(): EmailDraft { return { name: '', subject: 'Sua reserva está confirmada — {{reservation_code}}', document: createEmptyEmailDocument() }; }

type NewBlockType = 'text' | 'image' | 'document' | 'button' | 'divider' | 'spacer';

function createBlock(type: NewBlockType): EmailBlock {
  const id = newBlockId();
  switch (type) {
    case 'text': return { id, type, parts: [{ kind: 'paragraph', align: 'left', items: [[{ text: 'Escreva sua mensagem aqui.' }]] }] };
    case 'image': return { id, type, source: { kind: 'restaurantBanner' }, alt: 'Imagem do The Wine Experience' };
    case 'document': return { id, type, source: { id: '', filename: 'Novo documento' }, label: 'Baixar documento' };
    case 'button': return { id, type, label: 'Ver minha reserva', href: '{{private_link}}' };
    case 'divider': return { id, type };
    default: return { id, type: 'spacer', size: 16 };
  }
}

function AssetUpload({ kind, onUploaded }: { kind: 'image' | 'document'; onUploaded: (result: { id: string; filename?: string }) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => { setBusy(true); try { const form = new FormData(); form.append('file', file); form.append('kind', kind); const response = await fetch('/api/admin/notifications/email/assets', { method: 'POST', body: form }); if (!response.ok) throw new Error(); onUploaded(await response.json() as { id: string; filename?: string }); } catch { /* status is handled by the parent save/test actions */ } finally { setBusy(false); } };
  return <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-xs font-semibold text-primary hover:border-primary">{busy ? <LoaderCircle className="animate-spin" size={14} /> : <Upload size={14} />} {kind === 'image' ? 'Enviar nova imagem' : 'Enviar documento'}<input type="file" className="sr-only" accept={kind === 'image' ? 'image/jpeg,image/png,image/webp' : '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} /></label>;
}

function TextBlockEditor({ block, onChange }: { block: Extract<EmailBlock, { type: 'text' }>; onChange: (block: EmailBlock) => void }) {
  const value = block.parts.flatMap((part) => part.items.map((item) => item.map((run) => run.text).join(''))).join('\n');
  return <div className="rounded border border-border bg-surface-muted p-3"><div className="mb-2 flex items-center gap-2 text-xs text-muted"><span className="rounded bg-surface px-2 py-1 font-semibold">Parágrafo</span><b>B</b><i>I</i><Link2 size={14} /></div><textarea aria-label="Conteúdo do texto" value={value} onChange={(event) => onChange({ ...block, parts: [{ kind: 'paragraph', align: 'left', items: event.target.value.split(/\n/).map((text) => [{ text }]) }] })} className="min-h-28 w-full resize-y rounded border border-border bg-surface p-3 text-sm text-foreground outline-none focus:border-primary" /></div>;
}

const BLOCK_META: Record<EmailBlock['type'], { title: string; icon: ReactNode }> = {
  text: { title: 'Texto', icon: <Type size={17} /> },
  image: { title: 'Imagem', icon: <ImageIcon size={17} /> },
  document: { title: 'Documento', icon: <FileText size={17} /> },
  button: { title: 'Botão', icon: <Link2 size={17} /> },
  divider: { title: 'Separador', icon: <Minus size={17} /> },
  spacer: { title: 'Espaçamento', icon: <Space size={17} /> },
};

function ImageBlockEditor({ block, onChange }: { block: Extract<EmailBlock, { type: 'image' }>; onChange: (block: EmailBlock) => void }) {
  const src = block.source.kind === 'restaurantBanner' ? '/assets/Rodape/foto-rodape-banner.webp' : `/api/email-assets/${block.source.id}`;
  return <div className="space-y-2"><div className="overflow-hidden rounded border border-border bg-surface-muted"><img src={src} alt={block.alt} className="h-32 w-full object-cover" /></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => onChange({ ...block, source: { kind: 'restaurantBanner' } })} className="rounded border border-border px-3 py-2 text-xs">Usar imagem padrão</button><AssetUpload kind="image" onUploaded={(result) => onChange({ ...block, source: { kind: 'asset', id: result.id } })} /></div><label className="block text-xs font-semibold text-muted">Texto alternativo<input value={block.alt} onChange={(event) => onChange({ ...block, alt: event.target.value })} className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm" /></label></div>;
}

function DocumentBlockEditor({ block, onChange }: { block: Extract<EmailBlock, { type: 'document' }>; onChange: (block: EmailBlock) => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface-muted p-3"><span className="text-sm">{block.source.filename}</span><AssetUpload kind="document" onUploaded={(result) => onChange({ ...block, source: { id: result.id, filename: result.filename ?? block.source.filename } })} /></div>;
}

function ButtonBlockEditor({ block, onChange }: { block: Extract<EmailBlock, { type: 'button' }>; onChange: (block: EmailBlock) => void }) {
  return <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold text-muted">Texto do botão<input value={block.label} onChange={(event) => onChange({ ...block, label: event.target.value })} className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm" /></label><label className="text-xs font-semibold text-muted">Link<input value={block.href} onChange={(event) => onChange({ ...block, href: event.target.value })} className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm" /></label></div>;
}

function SpacerBlockEditor({ block, onChange }: { block: Extract<EmailBlock, { type: 'spacer' }>; onChange: (block: EmailBlock) => void }) {
  return <label className="block text-xs font-semibold text-muted">Altura<select value={block.size} onChange={(event) => onChange({ ...block, size: Number(event.target.value) as 8 | 16 | 24 | 32 })} className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"><option value="8">8 px</option><option value="16">16 px</option><option value="24">24 px</option><option value="32">32 px</option></select></label>;
}

function BlockBody({ block, onChange }: { block: EmailBlock; onChange: (block: EmailBlock) => void }) {
  switch (block.type) {
    case 'text': return <TextBlockEditor block={block} onChange={onChange} />;
    case 'image': return <ImageBlockEditor block={block} onChange={onChange} />;
    case 'document': return <DocumentBlockEditor block={block} onChange={onChange} />;
    case 'button': return <ButtonBlockEditor block={block} onChange={onChange} />;
    case 'spacer': return <SpacerBlockEditor block={block} onChange={onChange} />;
    default: return null;
  }
}

function BlockCard({ block, index, total, onChange, onMove, onDuplicate, onRemove }: { block: EmailBlock; index: number; total: number; onChange: (block: EmailBlock) => void; onMove: (direction: -1 | 1) => void; onDuplicate: () => void; onRemove: () => void }) {
  const { title, icon } = BLOCK_META[block.type];
  return <article className="rounded-lg border border-border bg-surface p-3 shadow-sm"><div className="mb-3 flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-semibold text-foreground">{icon}{title}</div><div className="flex items-center gap-1 text-muted"><button type="button" aria-label="Mover para cima" disabled={index === 0} onClick={() => onMove(-1)}><MoveUp size={15} /></button><button type="button" aria-label="Mover para baixo" disabled={index === total - 1} onClick={() => onMove(1)}><MoveDown size={15} /></button><button type="button" aria-label="Duplicar bloco" onClick={onDuplicate}><Copy size={15} /></button><button type="button" aria-label="Remover bloco" onClick={onRemove} className="text-status-danger"><Trash2 size={15} /></button></div></div><BlockBody block={block} onChange={onChange} /></article>;
}

export function EmailBuilderPanel({ templates, onSaved }: Props) {
  const [draft, setDraft] = useState<EmailDraft>(freshDraft); const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false); const [testEmail, setTestEmail] = useState(''); const [templateOpen, setTemplateOpen] = useState(false);
  const rendered = useMemo(() => renderEmailDocument(draft, previewValues), [draft]); const usedVariables = extractUsedVariables(draft);
  const updateBlocks = (blocks: EmailBlock[]) => setDraft((current) => ({ ...current, document: { ...current.document, blocks } }));
  const updateBlock = (index: number, block: EmailBlock) => updateBlocks(draft.document.blocks.map((item, itemIndex) => itemIndex === index ? block : item));
  const addBlock = (type: NewBlockType) => updateBlocks([...draft.document.blocks, createBlock(type)]);
  const save = async () => { setBusy(true); try { const response = await fetch('/api/admin/notifications/email/templates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); if (!response.ok) throw new Error(); setStatus('Modelo salvo com sucesso.'); await onSaved(); } catch { setStatus('Não foi possível salvar o modelo.'); } finally { setBusy(false); } };
  const sendTest = async () => { if (!testEmail.trim()) { setStatus('Informe um e-mail para o teste.'); return; } setBusy(true); try { const response = await fetch('/api/admin/notifications/email/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, to: testEmail.trim() }) }); if (!response.ok) throw new Error(); setStatus('Teste enviado.'); } catch { setStatus('Não foi possível enviar o teste.'); } finally { setBusy(false); } };
  const broadcast = async () => { setBusy(true); try { const response = await fetch('/api/admin/notifications/email/prepare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); if (!response.ok) throw new Error(); const result = await response.json() as { prepared: number }; setStatus(`${result.prepared} cliente(s) compatível(is) foram identificados.`); } catch { setStatus('Não foi possível preparar a notificação.'); } finally { setBusy(false); } };
  return <section className="mt-6" aria-labelledby="email-builder-title"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><h2 id="email-builder-title" className="font-display text-3xl text-foreground">Criar notificação por e-mail</h2><p className="mt-1 text-sm text-muted">Crie e personalize a mensagem que será enviada aos clientes.</p></div><div className="flex flex-wrap gap-2"><div className="relative"><button type="button" onClick={() => setTemplateOpen((open) => !open)} className="admin-secondary-button"><FileText size={16} /> Usar template</button>{templateOpen && <div className="absolute right-0 z-20 mt-2 w-72 rounded border border-border bg-surface p-2 shadow-lg"><button type="button" onClick={() => { setDraft(freshDraft()); setTemplateOpen(false); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-surface-muted">Nenhum template</button>{templates.map((template) => <button type="button" key={template.id} onClick={() => { setDraft(normalizeLegacyTemplate(template)); setTemplateOpen(false); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-surface-muted">{template.name}</button>)}</div>}</div><button type="button" onClick={() => void save()} disabled={busy} className="admin-primary-button"><Save size={16} /> Salvar como template</button></div></div><div className="mt-5 grid gap-3 md:grid-cols-2"><label className="text-xs font-semibold text-muted">Nome interno da mensagem<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Ex.: Confirmação de reserva" className="mt-1 w-full rounded border border-border bg-surface px-3 py-3 text-sm text-foreground" /></label><label className="text-xs font-semibold text-muted">Assunto <span className="text-status-danger">*</span><input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} className="mt-1 w-full rounded border border-border bg-surface px-3 py-3 text-sm text-foreground" /></label></div><div className="mt-4 grid gap-4 xl:grid-cols-[minmax(180px,.62fr)_minmax(380px,1.65fr)_minmax(300px,1.1fr)] lg:grid-cols-2"><aside className="space-y-4 rounded-lg border border-border bg-surface p-4"><h3 className="font-semibold text-foreground">Adicionar bloco</h3><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">{([['text', 'Texto', Type], ['image', 'Imagem', ImageIcon], ['document', 'Documento', FileText], ['button', 'Botão', Link2], ['divider', 'Separador', Minus], ['spacer', 'Espaçamento', Space]] as const).map(([type, label, Icon]) => <button key={type} type="button" onClick={() => addBlock(type)} className="flex items-center gap-3 rounded border border-border bg-surface-muted px-3 py-3 text-left text-sm font-semibold hover:border-primary hover:text-primary"><Icon size={17} />{label}</button>)}</div><div><h3 className="font-semibold text-foreground">Variáveis disponíveis</h3><p className="mt-1 text-xs text-muted">Clique para inserir no assunto ou no bloco selecionado.</p><div className="mt-3 space-y-2">{notificationVariables.map((variable) => <button type="button" key={variable.key} onClick={() => setDraft((current) => ({ ...current, subject: current.subject + ` {{${variable.key}}}` }))} className={`flex w-full items-center gap-2 rounded border px-2 py-2 text-left text-xs ${usedVariables.includes(variable.key) ? 'border-primary/40 bg-primary/5' : 'border-border bg-surface-muted'}`}><span className="rounded bg-surface px-1.5 py-1 font-mono text-primary">{'{{}}'}</span><span><strong className="block text-foreground">{`{{${variable.key}}}`}</strong><span className="text-muted">{variable.label}</span></span></button>)}</div></div></aside><main className="space-y-3 rounded-lg border border-border bg-surface-muted p-4"><h3 className="font-semibold text-foreground">Conteúdo do e-mail</h3>{draft.document.blocks.map((block, index) => <BlockCard key={block.id} block={block} index={index} total={draft.document.blocks.length} onChange={(next) => updateBlock(index, next)} onMove={(direction) => { const next = index + direction; if (next < 0 || next >= draft.document.blocks.length) return; const blocks = [...draft.document.blocks]; [blocks[index], blocks[next]] = [blocks[next], blocks[index]]; updateBlocks(blocks); }} onDuplicate={() => updateBlocks([...draft.document.blocks.slice(0, index + 1), { ...block, id: newBlockId() }, ...draft.document.blocks.slice(index + 1)])} onRemove={() => updateBlocks(draft.document.blocks.filter((_, itemIndex) => itemIndex !== index))} />)}</main><section className="rounded-lg border border-border bg-surface p-4"><div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold text-foreground"><Eye size={17} /> Prévia do e-mail</h3><span className="rounded bg-surface-muted px-2 py-1 text-xs text-muted">Desktop</span></div><iframe title="Prévia do e-mail" sandbox="" srcDoc={rendered.html} className="h-[620px] w-full rounded border border-border bg-white" /></section></div>{status && <p role="status" className="mt-4 rounded border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">{status}</p>}<div className="sticky bottom-0 z-10 mt-5 flex flex-col justify-between gap-3 border-t border-border bg-background/95 py-4 backdrop-blur sm:flex-row sm:items-center"><div className="flex flex-wrap items-center gap-2"><input type="email" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} placeholder="E-mail para teste" className="rounded border border-border bg-surface px-3 py-2 text-sm" /><button type="button" onClick={() => void sendTest()} disabled={busy} className="admin-secondary-button"><Send size={16} /> Enviar teste</button></div><div className="flex gap-2"><button type="button" onClick={() => { setDraft(freshDraft()); setStatus('Rascunho restaurado.'); }} className="admin-secondary-button">Cancelar</button><button type="button" onClick={() => void broadcast()} disabled={busy} className="admin-primary-button">{busy ? <LoaderCircle className="animate-spin" size={16} /> : <Send size={16} />} Enviar notificação</button></div></div></section>;
}

import type { EmailBlock, EmailDraft, InlineRun } from './email-document';
import { previewValues } from './email-document';

const logoUrl = '/assets/Logos/logo_the_wine_branco_dourado_transparente.webp';
const bannerUrl = '/assets/Rodape/foto-rodape-banner.webp';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function safeHref(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;
  return '#';
}

function resolve(value: string, values: Record<string, string>): string {
  return value.replace(/{{\s*([a-z_]+)\s*}}/gi, (_, key: string) => values[key] ?? '');
}

function renderRuns(runs: InlineRun[], values: Record<string, string>): string {
  return runs.map((run) => {
    let content = escapeHtml(resolve(run.text, values));
    if (run.bold) content = `<strong>${content}</strong>`;
    if (run.italic) content = `<em>${content}</em>`;
    if (run.underline) content = `<u>${content}</u>`;
    if (run.href) content = `<a href="${escapeHtml(safeHref(resolve(run.href, values)))}" style="color:#7B203D">${content}</a>`;
    return content;
  }).join('');
}

function renderDocumentBlock(block: Extract<EmailBlock, { type: 'document' }>, values: Record<string, string>): { html: string; text: string } {
  const label = resolve(block.label, values); const href = `/api/email-assets/${encodeURIComponent(block.source.id)}`;
  return { html: `<p style="margin:18px 0"><a href="${href}" style="color:#7B203D;font-weight:700;text-decoration:underline">${escapeHtml(label || block.source.filename)}</a></p>`, text: `${label || block.source.filename}: ${href}` };
}

function renderBlock(block: EmailBlock, values: Record<string, string>): { html: string; text: string } {
  if (block.type === 'image') {
    const src = block.source.kind === 'restaurantBanner' ? bannerUrl : `/api/email-assets/${encodeURIComponent(block.source.id)}`;
    return { html: `<img src="${src}" alt="${escapeHtml(resolve(block.alt, values))}" style="display:block;width:100%;max-height:280px;object-fit:cover;border-radius:4px" />`, text: `[Imagem: ${resolve(block.alt, values)}]` };
  }
  if (block.type === 'button') {
    const label = resolve(block.label, values);
    return { html: `<p style="margin:24px 0;text-align:center"><a href="${escapeHtml(safeHref(resolve(block.href, values)))}" style="display:inline-block;background:#7B203D;color:#fff;padding:14px 28px;border-radius:4px;text-decoration:none;font-weight:700">${escapeHtml(label)}</a></p>`, text: `${label}: ${resolve(block.href, values)}` };
  }
  if (block.type === 'document') {
    return renderDocumentBlock(block, values);
  }
  if (block.type === 'divider') return { html: '<hr style="border:0;border-top:1px solid #e5e0d8;margin:20px 0" />', text: '---' };
  if (block.type === 'spacer') return { html: `<div style="height:${block.size}px;line-height:${block.size}px">&nbsp;</div>`, text: '' };
  const html = block.parts.map((part) => {
    const tag = part.kind === 'heading' ? 'h2' : part.kind === 'bulletList' ? 'li' : part.kind === 'orderedList' ? 'li' : 'p';
    const content = part.items.map((item) => `<${tag} style="text-align:${part.align};margin:0 0 12px">${renderRuns(item, values)}</${tag}>`).join('');
    return part.kind === 'bulletList' ? `<ul style="padding-left:22px">${content}</ul>` : part.kind === 'orderedList' ? `<ol style="padding-left:22px">${content}</ol>` : content;
  }).join('');
  const text = block.parts.flatMap((part) => part.items.map((item) => item.map((run) => resolve(run.text, values)).join(''))).join('\n');
  return { html, text };
}

export function renderEmailDocument(draft: EmailDraft, values: Record<string, string> = previewValues, publicOrigin = ''): { subject: string; html: string; text: string } {
  const normalizedValues = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value ?? '')]));
  const blocks = draft.document.blocks.map((block) => renderBlock(block, normalizedValues));
  const subject = resolve(draft.subject, normalizedValues);
  const bodyHtml = blocks.map((block) => block.html).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3ed;font-family:Arial,sans-serif;color:#25221e"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f3ed;padding:24px 10px"><tr><td align="center"><table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#fff;border:1px solid #e5e0d8"><tr><td style="background:#080808;padding:22px;text-align:center"><img src="${publicOrigin}${logoUrl}" alt="The Wine Experience" style="width:190px;max-width:70%;height:auto" /></td></tr><tr><td style="padding:24px">${bodyHtml}</td></tr><tr><td style="padding:18px 24px;background:#f6f3ed;color:#766f67;font-size:12px;text-align:center">The Wine Experience · Reservas</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text: blocks.map((block) => block.text).filter(Boolean).join('\n\n') };
}


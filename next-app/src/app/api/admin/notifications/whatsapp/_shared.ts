import { NextResponse } from 'next/server';
import { AdminAuthError, requireAdminSession } from '@/server/admin/auth';
import { hasTrustedOrigin } from '@/server/customer-auth/origin';
export async function parseAdminRequest(request: Request): Promise<unknown> { if (!hasTrustedOrigin(request)) throw new Error('untrusted_origin'); await requireAdminSession(); if (Number(request.headers.get('content-length') ?? 0) > 32768) throw new Error('payload_too_large'); return JSON.parse(await request.text()); }
export function json(data: unknown, status = 200) { return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } }); }
export function failure(error: unknown) { if (error instanceof AdminAuthError) return json({ error: 'unauthorized' }, 401); if (error instanceof Error && error.message === 'untrusted_origin') return json({ error: 'untrusted_origin' }, 403); if (error instanceof SyntaxError) return json({ error: 'invalid_json' }, 400); return json({ error: 'storage_unavailable' }, 503); }

import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2';
import { getDatabasePool } from '@/server/db';

type AssetRow = RowDataPacket & { mimeType: string; blobData: Buffer };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id < 1) return new NextResponse('Not found', { status: 404 });
  try {
    const [rows] = await getDatabasePool().query<AssetRow[]>(`SELECT mime_type AS mimeType, blob_data AS blobData FROM notification_email_assets WHERE id = ? LIMIT 1`, [id]);
    const asset = rows[0];
    if (!asset) return new NextResponse('Not found', { status: 404 });
    return new NextResponse(new Uint8Array(asset.blobData), { headers: { 'Content-Type': asset.mimeType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'; img-src 'self'" } });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}

import type { ResultSetHeader } from 'mysql2';
import { getDatabasePool } from '@/server/db';
export const messageImageTypes = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
export async function storeMessageImage(file: File): Promise<{ id: string; url: string }> {
  if (file.size < 1 || file.size > 2 * 1024 * 1024 || !messageImageTypes.has(file.type)) throw new Error('invalid_image');
  const bytes = Buffer.from(await file.arrayBuffer());
  const validMagic = file.type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : file.type === 'image/jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) : bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!validMagic) throw new Error('invalid_image');
  const [result] = await getDatabasePool().execute<ResultSetHeader>(`INSERT INTO notification_email_assets (filename, mime_type, byte_size, width, height, blob_data) VALUES (?, ?, ?, NULL, NULL, ?)`, [file.name.slice(0, 160), file.type, bytes.length, bytes]);
  return { id: String(result.insertId), url: `/api/email-assets/${result.insertId}` };
}

const documentTypes = new Set(['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
export async function storeMessageDocument(file: File): Promise<{ id: string; url: string; filename: string }> {
  if (file.size < 1 || file.size > 10 * 1024 * 1024 || !documentTypes.has(file.type)) throw new Error('invalid_document');
  const bytes = Buffer.from(await file.arrayBuffer());
  const validMagic = file.type === 'application/pdf'
    ? bytes.subarray(0, 5).toString('ascii') === '%PDF-'
    : bytes.subarray(0, 2).equals(Buffer.from([0xD0, 0xCF])) || bytes.subarray(0, 2).equals(Buffer.from([0x50, 0x4B]));
  if (!validMagic) throw new Error('invalid_document');
  const [result] = await getDatabasePool().execute<ResultSetHeader>(`INSERT INTO notification_email_assets (filename, mime_type, byte_size, width, height, blob_data) VALUES (?, ?, ?, NULL, NULL, ?)`, [file.name.slice(0, 160), file.type, bytes.length, bytes]);
  return { id: String(result.insertId), url: `/api/email-assets/${result.insertId}`, filename: file.name.slice(0, 160) };
}

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_DOCUMENT_EXTENSIONS_LABEL = 'PDF, JPG, atau PNG';

export function getUploadsRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (!configured) {
    return path.resolve(PROJECT_ROOT, 'uploads');
  }
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(PROJECT_ROOT, configured);
}

/**
 * [IMP-10] & [NFR-01] Memeriksa tanda tangan biner (magic bytes) berkas
 * untuk memastikan format berkas benar-benar PDF, PNG, atau JPEG (bukan ekstensi palsu).
 */
export function detectMimeFromBuffer(
  buffer: Buffer
): { mimeType: 'application/pdf' | 'image/png' | 'image/jpeg'; extension: string } | null {
  if (buffer.length < 4) {
    return null;
  }

  // PDF: %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', extension: 'pdf' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  return null;
}

export function sanitizeOriginalFilename(rawName: string): string {
  const base = path.basename(rawName || 'dokumen').replace(/[^\w.\-() ]+/g, '_');
  const trimmed = base.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 200) : 'dokumen';
}

export function resolveStoredFilePath(
  bucket: 'requests' | 'results',
  requestId: string,
  storedName: string
): string {
  const root = getUploadsRoot();
  const safeRequestId = path.basename(requestId);
  const safeStoredName = path.basename(storedName);
  const resolved = path.resolve(root, bucket, safeRequestId, safeStoredName);

  if (!resolved.startsWith(path.resolve(root) + path.sep)) {
    throw new Error('Invalid document storage path.');
  }

  return resolved;
}

export function resolveRequestDocumentPath(
  requestId: string,
  storedName: string
): string {
  return resolveStoredFilePath('requests', requestId, storedName);
}

export function resolveRequestResultPath(
  requestId: string,
  storedName: string
): string {
  return resolveStoredFilePath('results', requestId, storedName);
}

export async function saveStoredFile(
  bucket: 'requests' | 'results',
  requestId: string,
  docId: string,
  extension: string,
  buffer: Buffer
): Promise<{ storedName: string; fullPath: string }> {
  const storedName = `${path.basename(docId)}.${extension}`;
  const fullPath = resolveStoredFilePath(bucket, requestId, storedName);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);

  return { storedName, fullPath };
}

export async function saveRequestDocumentFile(
  requestId: string,
  docId: string,
  extension: string,
  buffer: Buffer
): Promise<{ storedName: string; fullPath: string }> {
  return saveStoredFile('requests', requestId, docId, extension, buffer);
}

export async function saveRequestResultFile(
  requestId: string,
  docId: string,
  extension: string,
  buffer: Buffer
): Promise<{ storedName: string; fullPath: string }> {
  return saveStoredFile('results', requestId, docId, extension, buffer);
}

export async function deleteStoredFile(
  bucket: 'requests' | 'results',
  requestId: string,
  storedName: string
): Promise<void> {
  try {
    const fullPath = resolveStoredFilePath(bucket, requestId, storedName);
    await fs.unlink(fullPath);
  } catch {
    // Abaikan jika file sudah tidak ada di disk
  }
}

export async function deleteRequestDocumentFile(
  requestId: string,
  storedName: string
): Promise<void> {
  return deleteStoredFile('requests', requestId, storedName);
}

export async function deleteRequestResultFile(
  requestId: string,
  storedName: string
): Promise<void> {
  return deleteStoredFile('results', requestId, storedName);
}

import zlib from 'zlib';
import { prisma } from '@/lib/prisma';

let ensuredColumns = false;

const FORMAT_MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  pdf: 'application/pdf',
  '.jpg': 'image/jpeg',
  jpg: 'image/jpeg',
  '.jpeg': 'image/jpeg',
  jpeg: 'image/jpeg',
  '.png': 'image/png',
  png: 'image/png',
  '.webp': 'image/webp',
  webp: 'image/webp',
};

export function resolveDocumentMime(extOrFormat?: string | null, fallbackMime?: string | null): string {
  const key = (extOrFormat || '').trim().toLowerCase();
  if (key && FORMAT_MIME_MAP[key]) {
    return FORMAT_MIME_MAP[key];
  }
  const cleanFallback = (fallbackMime || '').trim().toLowerCase();
  if (
    cleanFallback === 'application/pdf' ||
    cleanFallback === 'image/jpeg' ||
    cleanFallback === 'image/png' ||
    cleanFallback === 'image/webp'
  ) {
    return cleanFallback;
  }
  return 'application/octet-stream';
}

/**
 * Menambahkan kolom penyimpanan biner terkompresi di tabel `dokumen_persyaratan` MySQL secara aman bila belum ada.
 */
export async function ensureDokumenStorageColumns(): Promise<void> {
  if (ensuredColumns) return;

  const requiredColumns: Array<{ name: string; ddl: string }> = [
    { name: 'file_data', ddl: 'ALTER TABLE dokumen_persyaratan ADD COLUMN file_data LONGBLOB NULL' },
    { name: 'mime_type', ddl: 'ALTER TABLE dokumen_persyaratan ADD COLUMN mime_type VARCHAR(120) NULL' },
    { name: 'compression_encoding', ddl: 'ALTER TABLE dokumen_persyaratan ADD COLUMN compression_encoding VARCHAR(20) NULL' },
    { name: 'original_size', ddl: 'ALTER TABLE dokumen_persyaratan ADD COLUMN original_size INT NULL' },
    { name: 'compressed_size', ddl: 'ALTER TABLE dokumen_persyaratan ADD COLUMN compressed_size INT NULL' },
  ];

  const existingRows = await prisma.$queryRaw<Array<{ COLUMN_NAME: string }>>`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'dokumen_persyaratan'
  `;

  const existingSet = new Set(existingRows.map((r) => r.COLUMN_NAME.toLowerCase()));
  for (const col of requiredColumns) {
    if (!existingSet.has(col.name)) {
      await prisma.$executeRawUnsafe(col.ddl);
    }
  }

  ensuredColumns = true;
}

/**
 * Mengompresi buffer berkas pada sisi server menggunakan gzip level 9 jika menghasilkan ukuran lebih kecil.
 */
export function compressDocumentBuffer(
  buffer: Buffer,
  extOrFormat?: string | null,
  mimeHint?: string | null
): {
  payloadBuffer: Buffer;
  encoding: 'gzip' | 'identity';
  compressedSize: number;
  resolvedMime: string;
} {
  const resolvedMime = resolveDocumentMime(extOrFormat, mimeHint);
  const gzipped = zlib.gzipSync(buffer, { level: 9 });

  if (gzipped.length < buffer.length) {
    return {
      payloadBuffer: gzipped,
      encoding: 'gzip',
      compressedSize: gzipped.length,
      resolvedMime,
    };
  }

  return {
    payloadBuffer: buffer,
    encoding: 'identity',
    compressedSize: buffer.length,
    resolvedMime,
  };
}

/**
 * Mendekompresi buffer dari kolom `file_data` database sesuai `compression_encoding`.
 */
export function decompressDocumentBuffer(
  buffer: Buffer,
  encoding?: string | null
): Buffer {
  if ((encoding || '').toLowerCase() === 'gzip') {
    return zlib.gunzipSync(buffer);
  }
  return buffer;
}

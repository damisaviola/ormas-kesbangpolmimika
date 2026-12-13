/**
 * Konstanta batas ukuran maksimal dan validasi berkas unggahan (PDF & Foto)
 * yang digunakan secara seragam di sisi klien maupun server.
 */

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.pdf',
  ...ALLOWED_IMAGE_EXTENSIONS,
] as const;

export const ALLOWED_UPLOAD_MIMES = [
  'application/pdf',
  ...ALLOWED_IMAGE_MIMES,
  '',
  'application/octet-stream',
] as const;

export const MAX_PDF_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB (sebelum kompresi)

export const MAX_PDF_SERVER_BYTES = MAX_PDF_INPUT_BYTES; // 5 MB
export const MAX_IMAGE_SERVER_BYTES = Math.round(1.5 * 1024 * 1024); // 1.5 MB (sesudah kompresi klien)

export const MAX_KEGIATAN_PDF_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMAGE_DATAURL_CHARS = 1_100_000; // ~800 KB sesudah kompresi
export const MAX_PDF_DATAURL_CHARS = 2_800_000; // ~2 MB PDF

export const IMAGE_COMPRESSION_PRESETS = {
  document: {
    maxWidth: 1280,
    maxHeight: 1280,
    targetMaxBytes: 350 * 1024, // Target <= 350 KB
    initialQuality: 0.72,
    minQuality: 0.45,
  },
  compact: {
    maxWidth: 1080,
    maxHeight: 1080,
    targetMaxBytes: 240 * 1024, // Target <= 240 KB
    initialQuality: 0.7,
    minQuality: 0.42,
  },
} as const;

export type ImageCompressionPreset = keyof typeof IMAGE_COMPRESSION_PRESETS;
export type ClientUploadMode = 'pdf-or-image' | 'image-only' | 'kegiatan-attachment';

export function formatUploadBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function getFileExtension(fileName?: string | null): string {
  const trimmed = (fileName || '').trim();
  const dotIdx = trimmed.lastIndexOf('.');
  return dotIdx >= 0 ? trimmed.slice(dotIdx).toLowerCase() : '';
}

export function isPdfUploadFile(file: { name?: string | null; type?: string | null }): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  const ext = getFileExtension(file.name);
  return mime === 'application/pdf' || ext === '.pdf';
}

export function isImageUploadFile(file: { name?: string | null; type?: string | null }): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  const ext = getFileExtension(file.name);
  return (
    (ALLOWED_IMAGE_MIMES as readonly string[]).includes(mime) ||
    (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)
  );
}

/**
 * Validasi batas ukuran maksimal dan format berkas di sisi klien sebelum kompresi & unggah.
 */
export function validateClientUploadFile(
  file: File,
  mode: ClientUploadMode = 'pdf-or-image'
): { ok: true; kind: 'pdf' | 'image' } | { ok: false; error: string } {
  if (!file || file.size <= 0) {
    return { ok: false, error: 'Berkas tidak boleh kosong (0 byte).' };
  }

  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase().trim();

  if (mode === 'image-only') {
    const validExt = (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);
    const validMime =
      !mime || (ALLOWED_IMAGE_MIMES as readonly string[]).includes(mime);
    if (!validExt || !validMime) {
      return {
        ok: false,
        error: 'Format foto harus berupa JPG, JPEG, PNG, atau WEBP.',
      };
    }
    if (file.size > MAX_IMAGE_INPUT_BYTES) {
      return {
        ok: false,
        error: `Ukuran foto maksimal ${formatUploadBytes(MAX_IMAGE_INPUT_BYTES, 0)} sebelum dikompresi (berkas Anda: ${formatUploadBytes(file.size)}).`,
      };
    }
    return { ok: true, kind: 'image' };
  }

  const isPdf = isPdfUploadFile(file);
  const isImage = isImageUploadFile(file);

  if (!isPdf && !isImage) {
    return {
      ok: false,
      error: 'Format berkas tidak didukung. Gunakan PDF, JPG, JPEG, PNG, atau WEBP.',
    };
  }

  if (mime && !(ALLOWED_UPLOAD_MIMES as readonly string[]).includes(mime)) {
    return {
      ok: false,
      error: `Tipe berkas "${mime}" tidak diizinkan.`,
    };
  }

  if (isPdf) {
    const maxPdf =
      mode === 'kegiatan-attachment' ? MAX_KEGIATAN_PDF_INPUT_BYTES : MAX_PDF_INPUT_BYTES;
    if (file.size > maxPdf) {
      return {
        ok: false,
        error: `Ukuran file PDF maksimal ${formatUploadBytes(maxPdf, 0)} (berkas Anda: ${formatUploadBytes(file.size)}).`,
      };
    }
    return { ok: true, kind: 'pdf' };
  }

  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    return {
      ok: false,
      error: `Ukuran foto maksimal ${formatUploadBytes(MAX_IMAGE_INPUT_BYTES, 0)} sebelum dikompresi (berkas Anda: ${formatUploadBytes(file.size)}).`,
    };
  }

  return { ok: true, kind: 'image' };
}

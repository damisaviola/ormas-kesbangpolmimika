import {
  IMAGE_COMPRESSION_PRESETS,
  ImageCompressionPreset,
  formatUploadBytes,
  isImageUploadFile,
} from '@/lib/uploadLimits';

/**
 * Utilitas untuk kompresi file (Gambar & Dokumen) di sisi klien sebelum diunggah ke server / database
 */

export interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  ratio: number; // Persentase penghematan (misal: 75 untuk 75%)
  originalSizeFormatted: string;
  compressedSizeFormatted: string;
}

export interface CompressImageOptions {
  preset?: ImageCompressionPreset;
  maxWidth?: number;
  maxHeight?: number;
  targetMaxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
}

export const formatBytes = formatUploadBytes;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function encodeCanvasBest(
  img: HTMLImageElement,
  width: number,
  height: number,
  quality: number,
  preferWebp: boolean
): Promise<{ blob: Blob; mime: 'image/webp' | 'image/jpeg'; ext: '.webp' | '.jpg' } | null> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (preferWebp) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
    if (webpBlob && webpBlob.type === 'image/webp') {
      return { blob: webpBlob, mime: 'image/webp', ext: '.webp' };
    }
  }

  // Fallback ke JPEG dengan latar putih agar logo PNG transparan tidak menghitam
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (jpegBlob) {
    return { blob: jpegBlob, mime: 'image/jpeg', ext: '.jpg' };
  }
  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memproses gambar'));
    };
    img.src = objectUrl;
  });
}

/**
 * Kompresi gambar (JPG, PNG, WebP) secara adaptif menggunakan HTML5 Canvas (WebP-first + multi-pass)
 * agar ukuran berkas sangat ringan sebelum dikirim ke server/storage.
 */
export async function compressImage(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressionResult> {
  const originalSize = file.size;
  const presetConfig = IMAGE_COMPRESSION_PRESETS[options.preset ?? 'document'];
  const maxWidth = options.maxWidth ?? presetConfig.maxWidth;
  const maxHeight = options.maxHeight ?? presetConfig.maxHeight;
  const targetMaxBytes = options.targetMaxBytes ?? presetConfig.targetMaxBytes;
  const initialQuality = options.initialQuality ?? presetConfig.initialQuality;
  const minQuality = options.minQuality ?? presetConfig.minQuality;

  const img = await loadImageElement(file);

  let width = img.width;
  let height = img.height;
  if (width > maxWidth || height > maxHeight) {
    if (width > height) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    } else {
      width = Math.round((width * maxHeight) / height);
      height = maxHeight;
    }
  }

  const qualitySteps = Array.from(
    new Set([initialQuality, Math.max(minQuality, Number((initialQuality - 0.14).toFixed(2))), minQuality])
  );

  let bestEncoded: { blob: Blob; mime: 'image/webp' | 'image/jpeg'; ext: '.webp' | '.jpg' } | null = null;
  let canUseWebp = true;

  for (const q of qualitySteps) {
    const candidate = await encodeCanvasBest(img, width, height, q, canUseWebp);
    if (!candidate) break;
    if (candidate.mime !== 'image/webp') canUseWebp = false;

    if (!bestEncoded || candidate.blob.size < bestEncoded.blob.size) {
      bestEncoded = candidate;
    }
    if (candidate.blob.size <= targetMaxBytes) {
      break;
    }
  }

  // Jika masih melebihi target ukuran, perkecil resolusi tambahan 25%
  if (bestEncoded && bestEncoded.blob.size > targetMaxBytes && Math.max(width, height) > 720) {
    const scaled = await encodeCanvasBest(
      img,
      Math.round(width * 0.75),
      Math.round(height * 0.75),
      Math.max(minQuality, 0.52),
      canUseWebp
    );
    if (scaled && scaled.blob.size < bestEncoded.blob.size) {
      bestEncoded = scaled;
    }
  }

  if (!bestEncoded || bestEncoded.blob.size >= originalSize) {
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      ratio: 0,
      originalSizeFormatted: formatBytes(originalSize),
      compressedSizeFormatted: formatBytes(originalSize),
    };
  }

  const finalSize = bestEncoded.blob.size;
  const ratio = Math.max(0, Math.round(((originalSize - finalSize) / originalSize) * 100));
  const baseName = file.name.replace(/\.[^/.]+$/, '') || 'gambar';
  const compressedFile = new File([bestEncoded.blob], `${baseName}${bestEncoded.ext}`, {
    type: bestEncoded.mime,
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    originalSize,
    compressedSize: finalSize,
    ratio,
    originalSizeFormatted: formatBytes(originalSize),
    compressedSizeFormatted: formatBytes(finalSize),
  };
}

/**
 * Kompresi berkas (foto dioptimalkan di klien, PDF diteruskan untuk kompresi Brotli/Gzip di server)
 */
export async function compressDocument(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressionResult> {
  const originalSize = file.size;

  if (isImageUploadFile(file)) {
    return compressImage(file, options);
  }

  return {
    file,
    originalSize,
    compressedSize: originalSize,
    ratio: 0,
    originalSizeFormatted: formatBytes(originalSize),
    compressedSizeFormatted: formatBytes(originalSize),
  };
}

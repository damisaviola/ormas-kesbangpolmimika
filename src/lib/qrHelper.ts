import QRCode from 'qrcode';

/**
 * Membangun URL publik verifikasi QR Code Profil Digital Ormas.
 */
export function buildOrmasQrUrl(ormasId: string, origin?: string): string {
  const baseOrigin =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://menosidakkanda.kesbangpol-mimika.id');
  return `${baseOrigin}/verifikasi/${encodeURIComponent(ormasId)}`;
}

/**
 * Menghasilkan data URL PNG QR Code (ideal untuk iframe cetak PDF & pratinjau).
 */
export async function generateQrDataUrl(value: string, size = 180): Promise<string> {
  try {
    return await QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1D1D1F',
        light: '#FFFFFF',
      },
    });
  } catch (err) {
    console.error('Gagal membuat QR Code:', err);
    return '';
  }
}

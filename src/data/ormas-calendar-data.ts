import { parseFlexibleDate } from '@/lib/menosidak';
import { RegisteredOrmas } from '@/types/dashboard';

export interface OrmasCalendarItem {
  id: string;
  namaOrmas: string;
  singkatan?: string;
  jenisOrmas: string;
  nomorSk: string;
  ketuaUmum: string;
  alamat: string;
  distrik: string;
  telepon: string;
  email: string;
  tanggalMulai: string;       // Format: YYYY-MM-DD
  tanggalKadaluarsa: string;  // Format: YYYY-MM-DD
  masaBerlakuTahun: number;   // default 3 atau 5 tahun
}

export const ORMAS_CALENDAR_DATA: OrmasCalendarItem[] = [];

function toIsoDateOnly(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function mapRegisteredOrmasToCalendarItem(o: RegisteredOrmas): OrmasCalendarItem {
  const startParsed =
    parseFlexibleDate(o.tanggalTerbitSkt) ||
    parseFlexibleDate(o.tanggalPendirian) ||
    parseFlexibleDate(o.updatedAt) ||
    new Date();

  let expiryParsed =
    parseFlexibleDate(o.masaBerlakuSkt) || parseFlexibleDate(o.tanggalBerlaku);

  if (!expiryParsed) {
    expiryParsed = new Date(startParsed);
    expiryParsed.setFullYear(expiryParsed.getFullYear() + 5);
  }

  const yearsDiff = Math.max(
    1,
    Math.round(
      (expiryParsed.getTime() - startParsed.getTime()) / (1000 * 60 * 60 * 24 * 365)
    )
  );

  return {
    id: o.id,
    namaOrmas: o.namaOrmas,
    singkatan: o.singkatan,
    jenisOrmas: o.jenisOrmas,
    nomorSk: o.nomorSk && o.nomorSk !== '-' ? o.nomorSk : 'Belum Terbit',
    ketuaUmum: o.ketuaUmum || '-',
    alamat: o.alamat || '-',
    distrik: o.distrik || 'Mimika Baru',
    telepon: o.telepon || '-',
    email: o.email || '-',
    tanggalMulai: toIsoDateOnly(startParsed),
    tanggalKadaluarsa: toIsoDateOnly(expiryParsed),
    masaBerlakuTahun: yearsDiff,
  };
}

// Helper functions for expiry status detection
export type ExpiryStatus = 'aktif' | 'segera_berakhir' | 'kadaluarsa';

export interface ExpiryCalculation {
  status: ExpiryStatus;
  statusLabel: string;
  diffDays: number;
  message: string;
}

export function calculateExpiryStatus(expiryDateStr: string, referenceDate: Date = new Date()): ExpiryCalculation {
  const expiry = new Date(expiryDateStr);
  const now = new Date(referenceDate);
  // Strip hours
  expiry.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);

  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      status: 'kadaluarsa',
      statusLabel: 'Sudah Kadaluarsa',
      diffDays,
      message: `Kadaluarsa ${Math.abs(diffDays)} hari yang lalu`,
    };
  } else if (diffDays <= 90) {
    return {
      status: 'segera_berakhir',
      statusLabel: 'Segera Berakhir',
      diffDays,
      message: diffDays === 0 ? 'Jatuh tempo hari ini' : `Tersisa ${diffDays} hari lagi`,
    };
  } else {
    const years = Math.floor(diffDays / 365);
    const months = Math.floor((diffDays % 365) / 30);
    let timeStr = `${diffDays} hari lagi`;
    if (years > 0) {
      timeStr = `${years} thn ${months} bln lagi`;
    } else if (months > 0) {
      timeStr = `${months} bulan lagi`;
    }
    return {
      status: 'aktif',
      statusLabel: 'Masih Aktif',
      diffDays,
      message: `Aktif (${timeStr})`,
    };
  }
}

export const DEFAULT_JENIS_ORMAS_OPTIONS = [
  'ORMAS',
  'FKUB',
  'Kepemudaan',
  'Keagamaan',
  'Kebudayaan & Adat',
  'Profesi',
  'Sosial Kemasyarakatan',
  'Lingkungan Hidup',
  'LSM',
] as const;

export const DEFAULT_JABATAN_OPTIONS = [
  'Ketua',
  'Wakil Ketua',
  'Sekretaris',
  'Wakil Sekretaris',
  'Bendahara',
  'Wakil Bendahara',
  'Koordinator Lapangan',
  'Ketua Bidang',
  'Humas',
  'Dewan Penasihat',
  'Dewan Pembina',
  'Anggota',
] as const;

interface RawMasterJenisItem {
  namaJenis?: string;
  status?: string;
}

interface RawMasterJabatanItem {
  namaJabatan?: string;
  status?: string;
}

/**
 * Mengambil daftar jenis organisasi aktif dari /api/master/jenis-ormas dengan fallback aman.
 */
export async function fetchActiveJenisOrmasOptions(): Promise<string[]> {
  try {
    const res = await fetch('/api/master/jenis-ormas', { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok || !json.success || !Array.isArray(json.data)) {
      return [...DEFAULT_JENIS_ORMAS_OPTIONS];
    }
    const activeNames = (json.data as RawMasterJenisItem[])
      .filter((item) => item.status !== 'nonaktif' && item.namaJenis)
      .map((item) => item.namaJenis!.trim())
      .filter(Boolean);
    return activeNames.length > 0
      ? Array.from(new Set(activeNames))
      : [...DEFAULT_JENIS_ORMAS_OPTIONS];
  } catch {
    return [...DEFAULT_JENIS_ORMAS_OPTIONS];
  }
}

/**
 * Mengambil daftar jabatan aktif dari /api/master/jabatan dengan fallback aman.
 */
export async function fetchActiveJabatanOptions(): Promise<string[]> {
  try {
    const res = await fetch('/api/master/jabatan', { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok || !json.success || !Array.isArray(json.data)) {
      return [...DEFAULT_JABATAN_OPTIONS];
    }
    const activeNames = (json.data as RawMasterJabatanItem[])
      .filter((item) => item.status !== 'nonaktif' && item.namaJabatan)
      .map((item) => item.namaJabatan!.trim())
      .filter(Boolean);
    return activeNames.length > 0
      ? Array.from(new Set(activeNames))
      : [...DEFAULT_JABATAN_OPTIONS];
  } catch {
    return [...DEFAULT_JABATAN_OPTIONS];
  }
}

/**
 * Memastikan nilai lama pada record tetap tersedia di opsi dropdown walau sudah diubah/dinonaktifkan di master.
 */
export function withCurrentOption(options: readonly string[], currentValue?: string | null): string[] {
  const trimmed = (currentValue || '').trim();
  if (!trimmed || options.includes(trimmed)) return [...options];
  return [trimmed, ...options];
}

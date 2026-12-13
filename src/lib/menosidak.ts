export interface MimikaDistrictInfo {
  name: string;
  wilayah: 'Perkotaan & Sentral' | 'Pesisir & Timur' | 'Pesisir & Barat' | 'Pegunungan & Pedalaman';
  lat: number;
  lng: number;
  svgX: number;
  svgY: number;
}

/** Shared centered editorial container for desktop and mobile landing/public pages. */
export const PUBLIC_CONTAINER_CLASS =
  'w-full max-w-[1060px] mx-auto px-4 sm:px-6';

export const MIMIKA_DISTRICTS: MimikaDistrictInfo[] = [
  { name: 'Mimika Baru', wilayah: 'Perkotaan & Sentral', lat: -4.5481, lng: 136.8899, svgX: 465, svgY: 360 },
  { name: 'Wania', wilayah: 'Perkotaan & Sentral', lat: -4.565, lng: 136.912, svgX: 505, svgY: 388 },
  { name: 'Kuala Kencana', wilayah: 'Perkotaan & Sentral', lat: -4.4031, lng: 136.8611, svgX: 455, svgY: 300 },
  { name: 'Kwamki Narama', wilayah: 'Perkotaan & Sentral', lat: -4.462, lng: 136.842, svgX: 422, svgY: 325 },
  { name: 'Iwaka', wilayah: 'Perkotaan & Sentral', lat: -4.491, lng: 136.5084, svgX: 382, svgY: 342 },
  { name: 'Tembagapura', wilayah: 'Pegunungan & Pedalaman', lat: -4.1424, lng: 137.0907, svgX: 540, svgY: 135 },
  { name: 'Mimika Timur', wilayah: 'Pesisir & Timur', lat: -4.6731, lng: 136.8269, svgX: 560, svgY: 445 },
  { name: 'Mimika Tengah', wilayah: 'Pesisir & Barat', lat: -4.7378, lng: 136.5568, svgX: 332, svgY: 452 },
  { name: 'Mimika Timur Jauh', wilayah: 'Pesisir & Timur', lat: -4.703, lng: 137.16, svgX: 705, svgY: 472 },
  { name: 'Mimika Barat', wilayah: 'Pesisir & Barat', lat: -4.7139, lng: 136.443, svgX: 225, svgY: 418 },
  { name: 'Mimika Barat Tengah', wilayah: 'Pesisir & Barat', lat: -4.55, lng: 136.12, svgX: 152, svgY: 365 },
  { name: 'Mimika Barat Jauh', wilayah: 'Pesisir & Barat', lat: -4.42, lng: 135.72, svgX: 88, svgY: 305 },
  { name: 'Amar', wilayah: 'Pesisir & Barat', lat: -4.6229, lng: 136.1439, svgX: 192, svgY: 392 },
  { name: 'Hoya', wilayah: 'Pegunungan & Pedalaman', lat: -4.2551, lng: 137.263, svgX: 642, svgY: 168 },
  { name: 'Alama', wilayah: 'Pegunungan & Pedalaman', lat: -4.2619, lng: 137.8919, svgX: 745, svgY: 230 },
  { name: 'Jila', wilayah: 'Pegunungan & Pedalaman', lat: -4.241, lng: 137.5898, svgX: 695, svgY: 198 },
  { name: 'Agimuga', wilayah: 'Pegunungan & Pedalaman', lat: -4.6019, lng: 137.658, svgX: 785, svgY: 305 },
  { name: 'Jita', wilayah: 'Pesisir & Timur', lat: -4.8632, lng: 137.7022, svgX: 875, svgY: 478 },
];

export function resolveDistrictInfo(distrik?: string | null): MimikaDistrictInfo {
  const clean = (distrik || 'Mimika Baru')
    .replace(/^distrik\s+/i, '')
    .trim()
    .toLowerCase();

  return (
    MIMIKA_DISTRICTS.find((d) => d.name.toLowerCase() === clean) ||
    MIMIKA_DISTRICTS.find((d) => clean.includes(d.name.toLowerCase())) ||
    MIMIKA_DISTRICTS[0]
  );
}

export const CORE_DOKUMEN_KEYS = [
  'logo',
  'foto',
  'akta',
  'npwp',
  'adart',
  'program',
  'kepemilikan',
  'susunan',
] as const;

export const CORE_SURAT_KEYS = [
  'permohonan',
  'domisili',
  'formulir',
  'pernyataan',
  'keabsahan',
  'pengantar',
  'kemenkumham',
] as const;

const DOKUMEN_TITLE_TO_KEY: ReadonlyArray<[string, { key: string; isSurat: boolean }]> = [
  ['logo organisasi', { key: 'logo', isSurat: false }],
  ['foto kantor', { key: 'foto', isSurat: false }],
  ['lampiran metadata organisasi', { key: 'profil_metadata', isSurat: false }],
  ['akta notaris', { key: 'akta', isSurat: false }],
  ['npwp', { key: 'npwp', isSurat: false }],
  ['ad / art', { key: 'adart', isSurat: false }],
  ['dokumen program kerja', { key: 'program', isSurat: false }],
  ['dokumen bukti kepemilikan', { key: 'kepemilikan', isSurat: false }],
  ['dokumen susunan pengurus', { key: 'susunan', isSurat: false }],
  ['foto ktp ketua', { key: 'ktp_ketua', isSurat: false }],
  ['scan ktp ketua', { key: 'ktp_ketua', isSurat: false }],
  ['foto ktp sekretaris', { key: 'ktp_sekretaris', isSurat: false }],
  ['scan ktp sekretaris', { key: 'ktp_sekretaris', isSurat: false }],
  ['foto ktp bendahara', { key: 'ktp_bendahara', isSurat: false }],
  ['scan ktp bendahara', { key: 'ktp_bendahara', isSurat: false }],
  ['surat permohonan pendaftaran', { key: 'permohonan', isSurat: true }],
  ['surat permohonan', { key: 'permohonan', isSurat: true }],
  ['surat keterangan domisili', { key: 'domisili', isSurat: true }],
  ['scan formulir', { key: 'formulir', isSurat: true }],
  ['surat pernyataan', { key: 'pernyataan', isSurat: true }],
  ['surat pengantar keabsahan', { key: 'pengantar', isSurat: true }],
  ['surat keabsahan', { key: 'keabsahan', isSurat: true }],
  ['surat pengesahan kemenkumham / kemendagri', { key: 'kemenkumham', isSurat: true }],
];

/**
 * Memetakan judul dokumen pada database menjadi key internal checklist yang seragam.
 */
export function resolveDokumenKey(namaDokumen?: string | null): { key: string; isSurat: boolean } {
  const lower = (namaDokumen || '').toLowerCase().trim();
  const exact = DOKUMEN_TITLE_TO_KEY.find(([title]) => title === lower);
  if (exact) return exact[1];
  const partial = DOKUMEN_TITLE_TO_KEY.find(([title]) => lower.includes(title));
  if (partial) return partial[1];
  return {
    key: lower.replace(/[^a-z0-9]/g, '_') || 'dokumen',
    isSurat: false,
  };
}

export interface UnifiedProgressInput {
  namaOrmas?: string | null;
  singkatan?: string | null;
  jenisOrmas?: string | null;
  alamatSekretariat?: string | null;
  kodePos?: string | null;
  telepon?: string | null;
  dokumen?: Array<{ namaDokumen?: string | null; statusUnggah?: string | null }> | null;
  activeDocKeys?: string[] | null;
  activeSuratKeys?: string[] | null;
  pengurus?: Array<{ jabatan?: string | null }> | null;
  hasKetua?: boolean;
  hasSekretaris?: boolean;
  hasBendahara?: boolean;
  totalPengurus?: number;
}

export interface UnifiedProgressResult {
  percentage: number;
  completed: number;
  total: number;
  remaining: number;
  dokumenUploaded: number;
  dokumenTotal: number;
  suratUploaded: number;
  suratTotal: number;
  missingItems: string[];
}

function isFilledValue(val?: string | null): boolean {
  const clean = (val || '').trim();
  return Boolean(clean && clean !== '-' && !clean.toLowerCase().includes('belum dilengkapi'));
}

/**
 * Sumber kebenaran tunggal penghitungan progres kelengkapan berkas (25 item checklist:
 * 6 metadata + 8 dokumen + 7 surat + 3 pengurus inti + 1 keanggotaan) agar 100% sinkron
 * di portal Admin maupun Pemohon.
 */
export function calculateUnifiedOrganisasiProgress(
  input: UnifiedProgressInput
): UnifiedProgressResult {
  let completed = 0;
  const total = 25;
  const missingItems: string[] = [];

  // 1. Metadata Organisasi (6 item)
  const metaChecks: Array<[string, boolean]> = [
    ['Nama Organisasi', isFilledValue(input.namaOrmas)],
    ['Nama Singkat', isFilledValue(input.singkatan)],
    ['Jenis Organisasi', isFilledValue(input.jenisOrmas)],
    ['Alamat Sekretariat', isFilledValue(input.alamatSekretariat)],
    ['Kode Pos', isFilledValue(input.kodePos)],
    ['Nomor Telepon', isFilledValue(input.telepon)],
  ];
  for (const [label, ok] of metaChecks) {
    if (ok) completed += 1;
    else missingItems.push(label);
  }

  // 2. Dokumen (8 item) & 3. Surat (7 item)
  const docKeySet = new Set(input.activeDocKeys || []);
  const suratKeySet = new Set(input.activeSuratKeys || []);

  if (Array.isArray(input.dokumen)) {
    for (const d of input.dokumen) {
      const status = (d.statusUnggah || '').toLowerCase().trim();
      if (!status || status === 'belum_unggah' || status === 'perlu_revisi') continue;
      const resolved = resolveDokumenKey(d.namaDokumen);
      if (resolved.isSurat) suratKeySet.add(resolved.key);
      else docKeySet.add(resolved.key);
    }
  }

  let dokumenUploaded = 0;
  for (const k of CORE_DOKUMEN_KEYS) {
    if (docKeySet.has(k)) {
      dokumenUploaded += 1;
      completed += 1;
    }
  }
  if (dokumenUploaded < CORE_DOKUMEN_KEYS.length) {
    missingItems.push(`Dokumen Persyaratan (${dokumenUploaded}/${CORE_DOKUMEN_KEYS.length})`);
  }

  let suratUploaded = 0;
  for (const k of CORE_SURAT_KEYS) {
    if (suratKeySet.has(k)) {
      suratUploaded += 1;
      completed += 1;
    }
  }
  if (suratUploaded < CORE_SURAT_KEYS.length) {
    missingItems.push(`Surat Kelengkapan (${suratUploaded}/${CORE_SURAT_KEYS.length})`);
  }

  // 4. Pengurus Inti (3 item: Ketua, Sekretaris, Bendahara)
  const pengurusList = input.pengurus || [];
  const hasKetua =
    input.hasKetua ??
    pengurusList.some((p) => (p.jabatan || '').toLowerCase().includes('ketua'));
  const hasSekretaris =
    input.hasSekretaris ??
    pengurusList.some((p) => (p.jabatan || '').toLowerCase().includes('sekretaris'));
  const hasBendahara =
    input.hasBendahara ??
    pengurusList.some((p) => (p.jabatan || '').toLowerCase().includes('bendahara'));

  if (hasKetua) completed += 1;
  else missingItems.push('Pengurus: Ketua Umum');

  if (hasSekretaris) completed += 1;
  else missingItems.push('Pengurus: Sekretaris');

  if (hasBendahara) completed += 1;
  else missingItems.push('Pengurus: Bendahara');

  // 5. Daftar Anggota (1 item)
  const memberCount = input.totalPengurus ?? pengurusList.length;
  if (memberCount > 0) completed += 1;
  else missingItems.push('Daftar Anggota / Pengurus');

  const percentage = Math.round((completed / total) * 100);
  return {
    percentage,
    completed,
    total,
    remaining: Math.max(0, total - completed),
    dokumenUploaded,
    dokumenTotal: CORE_DOKUMEN_KEYS.length,
    suratUploaded,
    suratTotal: CORE_SURAT_KEYS.length,
    missingItems,
  };
}

export interface KelengkapanInput {
  namaOrmas?: string | null;
  singkatan?: string | null;
  jenisOrmas?: string | null;
  alamatSekretariat?: string | null;
  distrik?: string | null;
  kodePos?: string | null;
  telepon?: string | null;
  email?: string | null;
  nomorAktaNotaris?: string | null;
  namaNotaris?: string | null;
  npwpOrmas?: string | null;
  visiMisi?: string | null;
  tujuanOrganisasi?: string | null;
  nomorSkt?: string | null;
  statusSkt?: string | null;
  pengurusCount?: number;
  dokumenCount?: number;
  dokumenTerunggahCount?: number;
  dokumen?: Array<{ namaDokumen?: string | null; statusUnggah?: string | null }> | null;
  pengurus?: Array<{ jabatan?: string | null }> | null;
}

export interface KelengkapanResult {
  skor: number;
  kategori: 'Lengkap' | 'Cukup Lengkap' | 'Perlu Dilengkapi';
  missingItems: string[];
}

/**
 * Menghitung skor kelengkapan data Ormas (0-100%) berbasis checklist terpadu.
 */
export function calculateKelengkapanOrmas(input: KelengkapanInput): KelengkapanResult {
  const unified = calculateUnifiedOrganisasiProgress({
    namaOrmas: input.namaOrmas,
    singkatan: input.singkatan,
    jenisOrmas: input.jenisOrmas,
    alamatSekretariat: input.alamatSekretariat,
    kodePos: input.kodePos,
    telepon: input.telepon,
    dokumen: input.dokumen,
    pengurus: input.pengurus,
    totalPengurus: input.pengurus?.length ?? input.pengurusCount ?? 0,
  });

  const kategori: KelengkapanResult['kategori'] =
    unified.percentage >= 80
      ? 'Lengkap'
      : unified.percentage >= 50
      ? 'Cukup Lengkap'
      : 'Perlu Dilengkapi';

  return {
    skor: unified.percentage,
    kategori,
    missingItems: unified.missingItems,
  };
}

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 0,
  jan: 0,
  februari: 1,
  feb: 1,
  pebruari: 1,
  maret: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  agustus: 7,
  agu: 7,
  agt: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  november: 10,
  nov: 10,
  nopember: 10,
  desember: 11,
  des: 11,
};

/**
 * Mengurai string tanggal ISO, DD/MM/YYYY, atau format Indonesia ("14 Agustus 2026") dengan aman.
 */
export function parseFlexibleDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const str = String(value).trim();
  if (!str || str === '-' || str.toLowerCase().includes('tahun')) return null;

  // Format DD/MM/YYYY atau DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Format Indonesia: "14 Agustus 2026"
  const indoMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (indoMatch) {
    const monthIndex = INDONESIAN_MONTHS[indoMatch[2].toLowerCase()];
    if (monthIndex !== undefined) {
      const d = new Date(Number(indoMatch[3]), monthIndex, Number(indoMatch[1]));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface PemutakhiranAlert {
  kode: 'skt_kadaluarsa' | 'skt_segera_habis' | 'dokumen_kurang' | 'data_usang' | 'sekretariat_belum_lengkap';
  label: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface PemutakhiranEvaluation {
  needsAction: boolean;
  daysUntilExpiry: number | null;
  daysSinceUpdate: number;
  alerts: PemutakhiranAlert[];
}

export function evaluatePemutakhiranStatus(params: {
  statusSkt?: string | null;
  masaBerlakuSkt?: string | null;
  alamatSekretariat?: string | null;
  kelengkapanPersen: number;
  updatedAt?: string | Date | null;
  batasPengingatHari?: number;
  batasPemutakhiranHari?: number;
}): PemutakhiranEvaluation {
  const now = new Date();
  const warnDays = params.batasPengingatHari ?? 60;
  const staleDays = params.batasPemutakhiranHari ?? 180;
  const alerts: PemutakhiranAlert[] = [];

  const expiryDate = parseFlexibleDate(params.masaBerlakuSkt);
  let daysUntilExpiry: number | null = null;

  if (expiryDate) {
    daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysUntilExpiry < 0) {
      alerts.push({
        kode: 'skt_kadaluarsa',
        label: `Masa berlaku lewat ${Math.abs(daysUntilExpiry)} hari`,
        severity: 'critical',
      });
    } else if (daysUntilExpiry <= warnDays) {
      alerts.push({
        kode: 'skt_segera_habis',
        label: `Masa berlaku berakhir dalam ${daysUntilExpiry} hari`,
        severity: 'warning',
      });
    }
  } else if ((params.statusSkt || '').toLowerCase() === 'kadaluarsa') {
    alerts.push({
      kode: 'skt_kadaluarsa',
      label: 'Status terdaftar tercatat kedaluwarsa',
      severity: 'critical',
    });
  }

  const cleanAlamat = (params.alamatSekretariat || '').toLowerCase();
  if (!cleanAlamat || cleanAlamat === '-' || cleanAlamat.includes('belum dilengkapi')) {
    alerts.push({
      kode: 'sekretariat_belum_lengkap',
      label: 'Alamat sekretariat belum dilengkapi atau perlu konfirmasi',
      severity: 'warning',
    });
  }

  if (params.kelengkapanPersen < 80) {
    alerts.push({
      kode: 'dokumen_kurang',
      label: `Kelengkapan data baru ${params.kelengkapanPersen}% (perlu >= 80%)`,
      severity: params.kelengkapanPersen < 50 ? 'critical' : 'warning',
    });
  }

  const updatedDate = parseFlexibleDate(params.updatedAt);
  const daysSinceUpdate = updatedDate
    ? Math.max(0, Math.floor((now.getTime() - updatedDate.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  if (daysSinceUpdate > staleDays) {
    alerts.push({
      kode: 'data_usang',
      label: `Data belum diperbarui selama ${daysSinceUpdate} hari`,
      severity: 'info',
    });
  }

  return {
    needsAction: alerts.length > 0,
    daysUntilExpiry,
    daysSinceUpdate,
    alerts,
  };
}

// -------------------------------------------------------------
// RBAC MENOSIDAK KANDA (Superadmin Akses Penuh & Pengurus Ormas)
// -------------------------------------------------------------
export type AppUserRole = 'superadmin' | 'admin_ormas';

export const APP_ROLE_LABELS: Record<string, string> = {
  superadmin: 'Superadmin',
  admin: 'Superadmin',
  admin_ormas: 'Pengurus Ormas',
  pengguna: 'Pengurus Ormas',
};

export function getRoleDisplayName(role?: string | null): string {
  if (!role) return 'Superadmin';
  return APP_ROLE_LABELS[role] || role;
}

export function isKesbangpolStaffRole(role?: string | null): boolean {
  return ['superadmin', 'admin'].includes((role || '').toLowerCase());
}

export function canManageUsersAndSettings(role?: string | null): boolean {
  return ['superadmin', 'admin'].includes((role || '').toLowerCase());
}

export function canPrintOfficialSkt(role?: string | null): boolean {
  return ['superadmin', 'admin'].includes((role || '').toLowerCase());
}

/**
 * Mengecek apakah dokumen merupakan format gambar yang dapat ditampilkan sebagai pratinjau langsung.
 */
export function isImageDocument(format?: string | null, namaFile?: string | null): boolean {
  const cleanFmt = (format || '').trim().toUpperCase();
  if (['JPG', 'JPEG', 'PNG', 'WEBP'].includes(cleanFmt)) return true;
  return /\.(jpg|jpeg|png|webp)$/i.test((namaFile || '').trim());
}

export function getDokumenStatusMeta(statusUnggah?: string | null): {
  status: 'terverifikasi' | 'perlu_revisi' | 'sudah_unggah' | 'belum_unggah';
  label: string;
} {
  const s = (statusUnggah || '').toLowerCase().trim();
  if (s === 'terverifikasi') {
    return { status: 'terverifikasi', label: 'Terverifikasi' };
  }
  if (s === 'perlu_revisi') {
    return { status: 'perlu_revisi', label: 'Perlu Revisi' };
  }
  if (s === 'sudah_unggah') {
    return { status: 'sudah_unggah', label: 'Menunggu Verifikasi' };
  }
  return { status: 'belum_unggah', label: 'Belum Diunggah' };
}

import { RegisteredOrmas } from '@/types/dashboard';

/**
 * Data pratinjau lokal ketika endpoint database MySQL belum dapat dijangkau dari perangkat.
 * Tidak menggantikan data database saat koneksi /api/ormas aktif.
 */
export const OFFLINE_PREVIEW_ORMAS: RegisteredOrmas[] = [
  {
    id: 'ORM-PRV-001',
    namaOrmas: 'Forum Pemuda Peduli Mimika',
    singkatan: 'FPPM',
    jenisOrmas: 'Kepemudaan',
    kategori: 'Organisasi Kepemudaan',
    ketuaUmum: 'Yohanes Kambu',
    sekretaris: 'Maria Tipagau',
    bendahara: 'Daniel Pigai',
    alamat: 'Jl. Cenderawasih No. 45, SP2, Distrik Mimika Baru',
    alamatSekretariatMurni: 'Jl. Cenderawasih No. 45, SP2',
    distrik: 'Mimika Baru',
    kodePos: '99910',
    telepon: '0812-4800-1101',
    email: 'sekretariat@fppm-mimika.org',
    statusSk: 'Aktif',
    status: 'Resmi',
    statusSkt: 'Aktif',
    nomorSk: 'SKT-2026/001/BKB-MMK',
    noSkt: 'SKT-2026/001/BKB-MMK',
    tanggalBerlaku: '12 Jan 2029',
    kelengkapanPersen: 100,
    kelengkapanKategori: 'Lengkap',
    pengurusCount: 6,
    dokumenCount: 8,
    dokumenTerunggahCount: 8,
    latitude: -4.5442,
    longitude: 136.8861,
  },
  {
    id: 'ORM-PRV-002',
    namaOrmas: 'Sanggar Budaya Kamoro Bersatu',
    singkatan: 'SBKB',
    jenisOrmas: 'Kebudayaan & Adat',
    kategori: 'Pelestarian Adat & Seni',
    ketuaUmum: 'Matias Atapukang',
    sekretaris: 'Veronika Mote',
    bendahara: 'Paulus Natkime',
    alamat: 'Jl. Budi Utomo No. 18, Distrik Mimika Baru',
    alamatSekretariatMurni: 'Jl. Budi Utomo No. 18',
    distrik: 'Mimika Baru',
    kodePos: '99910',
    telepon: '0812-4800-1102',
    email: 'kontak@kamorobersatu.org',
    statusSk: 'Aktif',
    status: 'Resmi',
    statusSkt: 'Aktif',
    nomorSk: 'SKT-2026/002/BKB-MMK',
    noSkt: 'SKT-2026/002/BKB-MMK',
    tanggalBerlaku: '20 Feb 2029',
    kelengkapanPersen: 95,
    kelengkapanKategori: 'Lengkap',
    pengurusCount: 5,
    dokumenCount: 8,
    dokumenTerunggahCount: 8,
    latitude: -4.5534,
    longitude: 136.8958,
  },
  {
    id: 'ORM-PRV-003',
    namaOrmas: 'Himpunan Kerukunan Lintas Umat Wania',
    singkatan: 'HKLUW',
    jenisOrmas: 'Keagamaan',
    kategori: 'Pembinaan Kerukunan',
    ketuaUmum: 'Hendra Wijaya',
    sekretaris: 'Yusuf Alamsyah',
    bendahara: 'Ruth Kogoya',
    alamat: 'Jl. Hasanuddin Pasar Sentral, Distrik Wania',
    alamatSekretariatMurni: 'Jl. Hasanuddin Pasar Sentral',
    distrik: 'Wania',
    kodePos: '99912',
    telepon: '0812-4800-1103',
    email: 'info@kerukunanwania.org',
    statusSk: 'Aktif',
    status: 'Resmi',
    statusSkt: 'Aktif',
    nomorSk: 'SKT-2026/003/BKB-MMK',
    noSkt: 'SKT-2026/003/BKB-MMK',
    tanggalBerlaku: '04 Mar 2029',
    kelengkapanPersen: 92,
    kelengkapanKategori: 'Lengkap',
    pengurusCount: 5,
    dokumenCount: 8,
    dokumenTerunggahCount: 8,
    latitude: -4.5668,
    longitude: 136.9142,
  },
  {
    id: 'ORM-PRV-004',
    namaOrmas: 'Komunitas Hijau Pesisir Timika',
    singkatan: 'KHPT',
    jenisOrmas: 'Lingkungan Hidup',
    kategori: 'Konservasi Mangrove & Pesisir',
    ketuaUmum: 'Albertus Ohee',
    sekretaris: 'Fransiska Beanal',
    bendahara: 'Rudi Setiawan',
    alamat: 'Jl. Poros Pomako Km. 4, Distrik Mimika Timur',
    alamatSekretariatMurni: 'Jl. Poros Pomako Km. 4',
    distrik: 'Mimika Timur',
    kodePos: '99961',
    telepon: '0812-4800-1104',
    email: 'admin@hijaupesisir.org',
    statusSk: 'Menunggu Verifikasi',
    status: 'Dalam Proses',
    statusSkt: 'Menunggu Verifikasi',
    nomorSk: 'REG-2026-014',
    noSkt: 'REG-2026-014',
    tanggalBerlaku: '-',
    kelengkapanPersen: 85,
    kelengkapanKategori: 'Cukup Lengkap',
    pengurusCount: 4,
    dokumenCount: 8,
    dokumenTerunggahCount: 7,
    latitude: -4.6715,
    longitude: 136.8294,
  },
  {
    id: 'ORM-PRV-005',
    namaOrmas: 'Ikatan Pekerja Profesional Kuala Kencana',
    singkatan: 'IPPKK',
    jenisOrmas: 'Profesi',
    kategori: 'Asosiasi Profesi & Keahlian',
    ketuaUmum: 'Budi Santoso',
    sekretaris: 'Christina Rumere',
    bendahara: 'Andi Pratama',
    alamat: 'Kompleks Perkantoran Kuala Kencana, Distrik Kuala Kencana',
    alamatSekretariatMurni: 'Kompleks Perkantoran Kuala Kencana',
    distrik: 'Kuala Kencana',
    kodePos: '99920',
    telepon: '0812-4800-1105',
    email: 'pengurus@ippkk-mimika.org',
    statusSk: 'Menunggu Verifikasi',
    status: 'Dalam Proses',
    statusSkt: 'Menunggu Verifikasi',
    nomorSk: 'REG-2026-015',
    noSkt: 'REG-2026-015',
    tanggalBerlaku: '-',
    kelengkapanPersen: 82,
    kelengkapanKategori: 'Cukup Lengkap',
    pengurusCount: 4,
    dokumenCount: 8,
    dokumenTerunggahCount: 7,
    latitude: -4.4048,
    longitude: 136.8632,
  },
  {
    id: 'ORM-PRV-006',
    namaOrmas: 'Paguyuban Sosial Kwamki Narama',
    singkatan: 'PSKN',
    jenisOrmas: 'Sosial Kemasyarakatan',
    kategori: 'Pelayanan Sosial & Bantuan',
    ketuaUmum: 'Melianus Tabuni',
    sekretaris: 'Sari Wulandari',
    bendahara: 'Tomas Wanimbo',
    alamat: 'Jl. Kwamki Lama No. 9, Distrik Kwamki Narama',
    alamatSekretariatMurni: 'Jl. Kwamki Lama No. 9',
    distrik: 'Kwamki Narama',
    kodePos: '99921',
    telepon: '0812-4800-1106',
    email: 'kontak@pskn-mimika.org',
    statusSk: 'Menunggu Verifikasi',
    status: 'Dalam Proses',
    statusSkt: 'Menunggu Verifikasi',
    nomorSk: 'REG-2026-016',
    noSkt: 'REG-2026-016',
    tanggalBerlaku: '-',
    kelengkapanPersen: 55,
    kelengkapanKategori: 'Perlu Dilengkapi',
    pengurusCount: 3,
    dokumenCount: 8,
    dokumenTerunggahCount: 4,
    latitude: -4.4635,
    longitude: 136.8438,
  },
];

const CLIENT_CACHE_TTL_MS = 30_000;
const FETCH_TIMEOUT_MS = 1800;

interface OrmasFallbackResult {
  data: RegisteredOrmas[];
  isOfflinePreview: boolean;
}

let cachedResult: OrmasFallbackResult | null = null;
let cachedAt = 0;
let inFlightFetch: Promise<OrmasFallbackResult> | null = null;

/**
 * Mengambil daftar Ormas dari /api/ormas dengan batas waktu singkat dan cache sesi,
 * lalu beralih ke data pratinjau lokal bila server/database belum terjangkau.
 */
export async function fetchOrmasListWithFallback(): Promise<OrmasFallbackResult> {
  if (typeof window !== 'undefined' && cachedResult && Date.now() - cachedAt < CLIENT_CACHE_TTL_MS) {
    return cachedResult;
  }

  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch('/api/ormas', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.success || !Array.isArray(json.data)) {
        throw new Error('Respons data Ormas tidak valid');
      }
      const result: OrmasFallbackResult = {
        data: json.data as RegisteredOrmas[],
        isOfflinePreview: false,
      };
      cachedResult = result;
      cachedAt = Date.now();
      return result;
    } catch {
      const fallback: OrmasFallbackResult = {
        data: OFFLINE_PREVIEW_ORMAS,
        isOfflinePreview: true,
      };
      cachedResult = fallback;
      cachedAt = Date.now();
      return fallback;
    } finally {
      clearTimeout(timer);
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

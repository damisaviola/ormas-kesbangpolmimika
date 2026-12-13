export type StatusPengajuan =
  | 'disiapkan'
  | 'diajukan'
  | 'ditolak'
  | 'resmi'
  | 'bubar'
  | 'ditangguhkan'
  | 'menunggu'
  | 'proses'
  | 'revisi'
  | 'perlu_revisi'
  | 'disetujui'
  | 'Disiapkan'
  | 'Diajukan'
  | 'Ditolak'
  | 'Resmi'
  | 'Bubar'
  | 'Ditangguhkan';
export type UserRole = 'admin' | 'pengguna';

export interface OrmasSubmission {
  id: string;
  ormasId?: string;
  namaOrmas: string;
  singkatan?: string;
  jenisOrmas: string;
  ketuaUmum: string;
  alamat?: string;
  alamatSekretariat?: string;
  pendaftar?: string;
  tanggalPengajuan: string;
  status: StatusPengajuan;
  nomorRegistrasi?: string;
  catatan?: string;
  berkasUrl?: string;
  distrik?: string;
  kodePos?: string;
  telepon?: string;
  email?: string;
  pendaftarEmail?: string;
  userId?: string;
  kategori?: string;
  isCustomSubmission?: boolean;
  totalDokumen?: number;
  totalSurat?: number;
  totalPengurus?: number;
  totalAnggota?: number;
  kelengkapanPersen?: number;
  kelengkapanCompleted?: number;
  kelengkapanTotal?: number;
  dokumenList?: Array<{
    id: string;
    namaDokumen: string;
    statusUnggah: string;
    namaFile?: string | null;
    fileUrl?: string | null;
    format?: string;
    deskripsi?: string | null;
    catatanVerifikator?: string | null;
    tanggalUnggah?: string | null;
  }>;
}

export interface RegisteredOrmas {
  id: string;
  namaOrmas: string;
  singkatan: string;
  jenisOrmas: string;
  kategori?: string;
  ketuaUmum: string;
  sekretaris?: string;
  bendahara?: string;
  alamat: string;
  alamatSekretariatMurni?: string;
  kelurahanDesa?: string;
  distrik?: string;
  kodePos?: string;
  telepon: string;
  email: string;
  statusSk: 'Aktif' | 'Perpanjangan' | 'Kadaluarsa' | 'Menunggu Verifikasi';
  status?: 'Resmi' | 'Dalam Proses';
  statusSkt?: string;
  nomorSk: string;
  noSkt?: string;
  tanggalTerbitSkt?: string;
  tanggalBerlaku: string;
  masaBerlakuSkt?: string;
  tanggalPendirian?: string;
  nomorAktaNotaris?: string;
  namaNotaris?: string;
  npwpOrmas?: string;
  visiMisi?: string;
  tujuanOrganisasi?: string;
  kelengkapanPersen?: number;
  kelengkapanKategori?: 'Lengkap' | 'Cukup Lengkap' | 'Perlu Dilengkapi';
  missingItems?: string[];
  pengurusCount?: number;
  dokumenCount?: number;
  dokumenTerunggahCount?: number;
  latitude?: number;
  longitude?: number;
  updatedAt?: string;
}

export interface MonitoringItem {
  id: string;
  ormasId: string;
  namaOrmas: string;
  tanggalMonitoring: string;
  lokasi: string;
  timMonitoring: string;
  kondisiOrganisasi: string;
  kondisiKepengurusan: string;
  checklistJson: string | null;
  aktivitasTerpantau: string | null;
  temuanMasalah: string | null;
  fotoDokumentasi: string | null;
  rekomendasi: string | null;
  status: 'dijadwalkan' | 'terlaksana' | 'perlu_tindak_lanjut';
  dibuatOleh: string | null;
  createdAt: string;
}

export interface PembinaanItem {
  id: string;
  ormasId: string | null;
  namaOrmas: string;
  jenisLayanan: 'pembinaan' | 'konsultasi' | 'pengaduan' | 'mediasi';
  judulKegiatan: string;
  tanggalKegiatan: string;
  lokasi: string | null;
  narasumber: string | null;
  pelapor: string | null;
  kontakPelapor: string | null;
  materiRingkas: string | null;
  hasilKegiatan: string | null;
  tindakLanjut: string | null;
  status: 'diajukan' | 'diproses' | 'selesai';
  createdAt: string;
}

export interface KegiatanOrmasItem {
  id: string;
  ormasId: string;
  namaOrmas: string;
  userEmail?: string | null;
  judulKegiatan: string;
  kategoriKegiatan: string;
  tanggalKegiatan: string;
  lokasi: string;
  jumlahPeserta: number;
  penanggungJawab: string | null;
  deskripsi: string;
  fotoDokumentasi: string | null;
  status: 'dilaporkan' | 'diterima' | 'perlu_perbaikan';
  catatanVerifikator: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface LogCetakItem {
  id: string;
  userId: string | null;
  namaUser: string;
  peranUser: string;
  jenisDokumen: string;
  formatKeluaran: 'PDF' | 'XLSX' | 'PRINT';
  nomorDokumen: string;
  ormasId: string | null;
  namaOrmas: string | null;
  ringkasanFilter: string | null;
  statusVerifikasi: string | null;
  createdAt: string;
}

export interface AppSettingsData {
  id: string;
  namaInstansi: string;
  alamatKantor: string;
  teleponKontak: string;
  emailLayanan: string;
  jamLayanan: string;
  namaKepalaBadan: string;
  nipKepalaBadan: string;
  jabatanPenandatangan: string;
  batasPengingatHari: number;
  batasPemutakhiranHari: number;
}

export interface UserAccount {
  id: string;
  nama: string;
  email: string;
  nip: string;
  nik?: string;
  role: UserRole;
  rawRole?: string;
  userType?: 'admin' | 'pengajuan';
  status: 'aktif' | 'nonaktif' | 'menunggu';
  instansi: string;
  terakhirLogin: string;
  tanggalDaftar?: string;
  telepon?: string;
  username?: string | null;
  jabatan?: string | null;
  keterangan?: string | null;
  password?: string;
  ormasId?: string | null;
  ormasNama?: string | null;
  singkatan?: string | null;
  statusSkt?: string | null;
  nomorTiket?: string | null;
  jumlahPengajuan?: number;
}

export interface JenisOrmasItem {
  id: string;
  kode: string;
  namaJenis: string;
  deskripsi: string;
  jumlahOrmas: number;
  status: 'aktif' | 'nonaktif';
}

export interface JabatanItem {
  id: string;
  kode: string;
  namaJabatan: string;
  tingkat: 'Utama' | 'Pengurus Harian' | 'Pembina/Penasihat' | 'Divisi';
  deskripsi: string;
  status: 'aktif' | 'nonaktif';
}

export interface DashboardMetric {
  title: string;
  value: number | string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
  description: string;
}

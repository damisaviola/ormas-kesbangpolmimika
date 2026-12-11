import { JenisOrmasItem, JabatanItem } from '@/types/dashboard';

export const INITIAL_JENIS_ORMAS: JenisOrmasItem[] = [
  {
    id: 'JNS-001',
    kode: 'ORMAS',
    namaJenis: 'ORMAS',
    deskripsi: 'Organisasi Kemasyarakatan umum di Kabupaten Mimika.',
    jumlahOrmas: 0,
    status: 'aktif',
  },
  {
    id: 'JNS-002',
    kode: 'FKUB',
    namaJenis: 'FKUB',
    deskripsi: 'Forum Kerukunan Umat Beragama Kabupaten Mimika.',
    jumlahOrmas: 0,
    status: 'aktif',
  },
];

export const INITIAL_JABATAN: JabatanItem[] = [
  {
    id: 'JBT-001',
    kode: 'KETUM',
    namaJabatan: 'Ketua Umum / Pembina Utama',
    tingkat: 'Utama',
    deskripsi: 'Pimpinan tertinggi penanggung jawab kegiatan dan legalitas organisasi.',
    status: 'aktif',
  },
  {
    id: 'JBT-002',
    kode: 'WAKET',
    namaJabatan: 'Wakil Ketua Umum',
    tingkat: 'Utama',
    deskripsi: 'Mendampingi dan mewakili Ketua Umum dalam operasional organisasi.',
    status: 'aktif',
  },
  {
    id: 'JBT-003',
    kode: 'SEKGEN',
    namaJabatan: 'Sekretaris / Sekretaris Jenderal',
    tingkat: 'Pengurus Harian',
    deskripsi: 'Penanggung jawab administrasi, korespondensi, dan dokumen organisasi.',
    status: 'aktif',
  },
  {
    id: 'JBT-004',
    kode: 'BENDA',
    namaJabatan: 'Bendahara Umum',
    tingkat: 'Pengurus Harian',
    deskripsi: 'Penanggung jawab tata kelola keuangan dan pelaporan anggaran.',
    status: 'aktif',
  },
  {
    id: 'JBT-005',
    kode: 'PEMBINA',
    namaJabatan: 'Dewan Pembina / Penasihat',
    tingkat: 'Pembina/Penasihat',
    deskripsi: 'Pengarah strategis dan penasihat pertimbangan keorganisasian.',
    status: 'aktif',
  },
];

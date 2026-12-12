import { OrmasTimelineStep } from '@/types/ormas-dashboard';

export const INITIAL_TIMELINE_STEPS: OrmasTimelineStep[] = [
  {
    stepNumber: 1,
    title: 'Pengisian Formulir & Unggah Dokumen',
    description: 'Seluruh berkas persyaratan diunggah lengkap oleh pemohon.',
    status: 'pending',
  },
  {
    stepNumber: 2,
    title: 'Verifikasi Administrasi Berkas',
    description: 'Petugas Kesbangpol memeriksa keabsahan notaris dan akta hukum.',
    status: 'pending',
  },
  {
    stepNumber: 3,
    title: 'Verifikasi Lapangan / Faktual',
    description: 'Peninjauan langsung sekretariat dan keabsahan pengurus oleh tim verifikator.',
    status: 'pending',
  },
  {
    stepNumber: 4,
    title: 'Penerbitan Surat Terdaftar & Dokumen Sah',
    description: 'Penandatanganan Surat Tanda Terdaftar oleh Kepala Badan Kesbangpol.',
    status: 'pending',
  },
];

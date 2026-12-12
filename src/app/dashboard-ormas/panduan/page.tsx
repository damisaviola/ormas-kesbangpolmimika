'use client';

import React from 'react';
import Link from 'next/link';

export default function OrmasPanduanPage() {
  const steps = [
    {
      stepNumber: 1,
      title: 'Daftarkan Organisasi',
      badge: 'Langkah 1',
      description: 'Isi nama resmi, singkatan, jenis organisasi, dan alamat sekretariat melalui menu Organisasi.',
      items: ['Nama Resmi Organisasi', 'Nama Singkat / Akronim', 'Jenis & Bidang Organisasi', 'Distrik & Alamat Sekretariat'],
    },
    {
      stepNumber: 2,
      title: 'Unggah 8 Dokumen Persyaratan',
      badge: 'Format PDF / Gambar',
      description: 'Lengkapi 8 berkas legalitas utama organisasi di tab Dokumen dengan ukuran jelas terbaca.',
      items: [
        'Logo Organisasi & Foto Sekretariat',
        'Akta Notaris Pendirian & NPWP Ormas',
        'AD / ART & Program Kerja',
        'Bukti Kepemilikan / Domisili Kantor & SK Pengurus',
      ],
    },
    {
      stepNumber: 3,
      title: 'Lengkapi Surat & Pernyataan Resmi',
      badge: 'Kelengkapan Surat',
      description: 'Isi data nomor surat permohonan dan unggah surat keterangan pendukung di tab Surat.',
      items: [
        'Surat Permohonan Pendaftaran',
        'Surat Keterangan Domisili Lurah / Kampung',
        'Formulir Isian Data Organisasi',
        'Surat Pernyataan Kesetiaan NKRI (Permendagri 57/2017)',
      ],
    },
    {
      stepNumber: 4,
      title: 'Input Pengurus Inti & Anggota',
      badge: 'Struktur Pengurus',
      description: 'Tambahkan Ketua, Sekretaris, Bendahara beserta foto KTP/pasfoto dan daftar anggota aktif.',
      items: ['Ketua Umum, Sekretaris & Bendahara', 'Pasfoto 4x6 & KTP Pengurus Inti', 'Biodata Pengurus & Daftar Anggota'],
    },
    {
      stepNumber: 5,
      title: 'Verifikasi Administrasi & Lapangan',
      badge: 'Proses Kesbangpol',
      description: 'Tim verifikator memeriksa berkas daring serta menjadwalkan tinjauan sekretariat bila diperlukan.',
      items: ['Pemeriksaan berkas administrasi (1–3 hari kerja)', 'Verifikasi faktual alamat sekretariat & papan nama'],
    },
    {
      stepNumber: 6,
      title: 'Penerbitan Surat Terdaftar & QR Profil Digital',
      badge: 'Selesai',
      description: 'Setelah disetujui Kepala Badan, organisasi tercatat resmi dengan masa berlaku 5 tahun.',
      items: ['Penerbitan Surat Tanda Terdaftar Kabupaten Mimika', 'QR Profil Digital aktif untuk verifikasi keabsahan'],
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Panduan Pendaftaran Organisasi
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            6 tahapan pengurusan tanda terdaftar organisasi di Bakesbangpol Mimika (Bebas Biaya).
          </p>
        </div>

        <Link
          href="/dashboard-ormas/organisasi"
          className="inline-flex items-center px-5 py-2 rounded-full text-[13px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors self-start sm:self-auto"
        >
          Buka Halaman Organisasi &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((step) => (
          <div
            key={step.stepNumber}
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-[#0071E3]/12 text-[#0071E3] dark:text-[#0A84FF] text-[12px] font-semibold flex items-center justify-center shrink-0">
                  {step.stepNumber}
                </span>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  {step.title}
                </h2>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] shrink-0">
                {step.badge}
              </span>
            </div>

            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
              {step.description}
            </p>

            <ul className="space-y-1.5 pt-1 text-[12px] text-[#424245] dark:text-[#E5E5EA]">
              {step.items.map((it, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] shrink-0" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

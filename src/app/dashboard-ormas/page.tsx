'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import OrmasDashboardLoading from '@/app/dashboard-ormas/loading';
import OrmasSubmissionModal, { OrmasSubmissionPayload } from '@/components/dashboard/OrmasSubmissionModal';
import { AppleModal, APPLE_MODAL_BTN_PRIMARY, APPLE_MODAL_BTN_SECONDARY } from '@/components/dashboard/AppleModal';
import TableBadge from '@/components/dashboard/TableBadge';
import QrCodeSvg from '@/components/dashboard/QrCodeSvg';
import { INITIAL_TIMELINE_STEPS } from '@/data/ormas-dashboard-data';
import { calculateUnifiedOrganisasiProgress } from '@/lib/menosidak';
import { buildOrmasQrUrl } from '@/lib/qrHelper';
import { exportToCsv, printBuktiTandaTerimaPdf } from '@/utils/exportUtils';

function calculateEstimatedCompletion(dateStr?: string | Date, currentStatus?: string) {
  const isDone = currentStatus === 'Disetujui' || currentStatus === 'disetujui' || currentStatus === 'resmi';
  if (isDone) {
    return {
      estimasiDate: 'Resmi Terbit',
      estimasiText: 'Selesai diverifikasi',
    };
  }

  if (!dateStr || dateStr === '-') {
    return {
      estimasiDate: '5–7 Hari Kerja',
      estimasiText: 'Setelah pengajuan dikirim',
    };
  }

  const baseDate = new Date(dateStr);
  if (isNaN(baseDate.getTime())) {
    return {
      estimasiDate: '5–7 Hari Kerja',
      estimasiText: 'SOP Bakesbangpol Mimika',
    };
  }

  const targetDate = new Date(baseDate);
  let addedWorkingDays = 0;
  while (addedWorkingDays < 5) {
    targetDate.setDate(targetDate.getDate() + 1);
    const day = targetDate.getDay();
    if (day !== 0 && day !== 6) {
      addedWorkingDays++;
    }
  }

  const formattedTargetDate = targetDate.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const now = new Date();
  const diffDays = Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const countdownText = diffDays <= 0 ? 'Tahap finalisasi' : `± ${Math.min(diffDays, 5)} hari kerja lagi`;

  return {
    estimasiDate: formattedTargetDate,
    estimasiText: countdownText,
  };
}

interface SubmissionResponseItem {
  id?: string;
  ormasId?: string;
  namaOrmas?: string;
  singkatan?: string;
  jenisOrmas?: string;
  nomorRegistrasi?: string;
  nomorTiket?: string;
  tanggalPengajuan?: string;
  tanggalPengajuanRaw?: string;
  status?: string;
  totalDokumen?: number;
  totalAnggota?: number;
  kelengkapanPersen?: number;
  kelengkapanCompleted?: number;
  kelengkapanTotal?: number;
  catatan?: string;
  petugasVerifikator?: string;
}

export default function OrmasBerandaPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);

  const [currentUser, setCurrentUser] = useState<{
    id?: string;
    nama?: string;
    email?: string;
    role?: string;
    ormasNama?: string;
    singkatan?: string;
  } | null>(null);

  const [hasSubmission, setHasSubmission] = useState(false);
  const [submission, setSubmission] = useState<{
    id?: string;
    ormasId?: string;
    namaOrmas: string;
    singkatan: string;
    jenisOrmas: string;
    nomorTiket: string;
    tanggalPengajuan: string;
    tanggalPengajuanRaw?: string;
    status: string;
    stepNumber: number;
    totalDokumen: number;
    kelengkapanPersen: number;
    kelengkapanCompleted: number;
    kelengkapanTotal: number;
    catatan?: string;
    petugasVerifikator?: string;
    estimasiTerbit: string;
    estimasiHariLagi: string;
  }>({
    namaOrmas: '',
    singkatan: '',
    jenisOrmas: 'Organisasi Kemasyarakatan',
    nomorTiket: '-',
    tanggalPengajuan: '-',
    status: 'Belum Diajukan',
    stepNumber: 0,
    totalDokumen: 0,
    kelengkapanPersen: 0,
    kelengkapanCompleted: 0,
    kelengkapanTotal: 25,
    estimasiTerbit: '5–7 Hari Kerja',
    estimasiHariLagi: 'Setelah pengajuan dikirim',
  });

  const [totalAnggota, setTotalAnggota] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  useEffect(() => {
    let isMounted = true;

    async function loadUserAndSubmission() {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
        const activeUser = stored ? JSON.parse(stored) : null;
        if (activeUser && isMounted) {
          setCurrentUser(activeUser);
        }

        const emailToSearch = activeUser?.email;
        const userIdToSearch = activeUser?.id;
        let targetSubmission: SubmissionResponseItem | null = null;

        if (emailToSearch || userIdToSearch) {
          const params = new URLSearchParams();
          if (userIdToSearch) params.append('userId', userIdToSearch);
          if (emailToSearch) params.append('email', emailToSearch);

          const res = await fetch(`/api/pengajuan?${params.toString()}`, { cache: 'no-store' });
          const json = await res.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0) {
            targetSubmission = json.data[0];
          }
        }

        if (targetSubmission && isMounted) {
          const rawStatus = (targetSubmission.status || 'menunggu').toLowerCase();
          let formattedStatus = 'Menunggu Verifikasi';
          let step = 2;

          if (rawStatus === 'disetujui' || rawStatus === 'resmi' || rawStatus === 'selesai' || rawStatus === 'aktif') {
            formattedStatus = 'Disetujui';
            step = 4;
          } else if (rawStatus === 'proses' || rawStatus === 'verifikasi lapangan' || rawStatus === 'lapangan') {
            formattedStatus = 'Verifikasi Lapangan';
            step = 3;
          } else if (rawStatus === 'ditolak') {
            formattedStatus = 'Ditolak';
            step = 0;
          } else if (rawStatus === 'revisi' || rawStatus === 'perlu_revisi') {
            formattedStatus = 'Perlu Perbaikan';
            step = 1;
          }

          const est = calculateEstimatedCompletion(
            targetSubmission.tanggalPengajuanRaw || targetSubmission.tanggalPengajuan,
            formattedStatus
          );

          const namaOrmasResolved = targetSubmission.namaOrmas || '';
          const realDocCount = targetSubmission.totalDokumen ?? 0;
          let realAnggotaCount = targetSubmission.totalAnggota ?? 0;

          if (namaOrmasResolved) {
            try {
              const memParams = new URLSearchParams();
              if (targetSubmission.ormasId) memParams.set('ormasId', String(targetSubmission.ormasId));
              memParams.set('namaOrmas', namaOrmasResolved);
              if (emailToSearch) memParams.set('userEmail', emailToSearch);
              const memRes = await fetch(`/api/pengurus?${memParams.toString()}`, { cache: 'no-store' });
              const memJson = await memRes.json();
              if (memJson.success && Array.isArray(memJson.data)) {
                realAnggotaCount = memJson.data.length;
              }
            } catch {
              // Abaikan fallback
            }
          }

          if (!isMounted) return;

          setSubmission({
            id: targetSubmission.id,
            ormasId: targetSubmission.ormasId,
            namaOrmas: namaOrmasResolved,
            singkatan: targetSubmission.singkatan || '',
            jenisOrmas: targetSubmission.jenisOrmas || 'Organisasi Kemasyarakatan',
            nomorTiket: targetSubmission.nomorRegistrasi || targetSubmission.nomorTiket || targetSubmission.id || '-',
            tanggalPengajuan: targetSubmission.tanggalPengajuan || '-',
            tanggalPengajuanRaw: targetSubmission.tanggalPengajuanRaw,
            status: formattedStatus,
            stepNumber: step,
            totalDokumen: realDocCount,
            kelengkapanPersen: targetSubmission.kelengkapanPersen ?? 0,
            kelengkapanCompleted: targetSubmission.kelengkapanCompleted ?? 0,
            kelengkapanTotal: targetSubmission.kelengkapanTotal ?? 25,
            catatan: targetSubmission.catatan,
            petugasVerifikator: targetSubmission.petugasVerifikator,
            estimasiTerbit: est.estimasiDate,
            estimasiHariLagi: est.estimasiText,
          });
          setTotalAnggota(realAnggotaCount);
          setHasSubmission(true);
          setIsLoading(false);
          return;
        }

        if (isMounted) {
          setHasSubmission(false);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Error fetching user submission in dashboard-ormas:', err);
        if (isMounted) {
          setHasSubmission(false);
          setIsLoading(false);
        }
      }
    }

    loadUserAndSubmission();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSubmissionSuccess = (newSub: OrmasSubmissionPayload) => {
    const tiket = newSub.nomorTiket || '-';
    const tglNow = newSub.tanggalPengajuan || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    const est = calculateEstimatedCompletion(new Date(), 'Menunggu Verifikasi');

    const progress = calculateUnifiedOrganisasiProgress({
      namaOrmas: newSub.namaOrganisasi,
      singkatan: newSub.namaSingkat,
      jenisOrmas: newSub.jenisOrganisasi,
      alamatSekretariat: newSub.alamatKantor,
      kodePos: newSub.kodePos,
      telepon: newSub.noTelepon || newSub.telepon,
      hasKetua: Boolean(newSub.ketuaUmum?.trim()),
      totalPengurus: newSub.ketuaUmum?.trim() ? 1 : 0,
    });

    setSubmission({
      id: newSub.id,
      ormasId: newSub.ormasId,
      namaOrmas: newSub.namaOrganisasi,
      singkatan: newSub.namaSingkat || '',
      jenisOrmas: newSub.jenisOrganisasi,
      nomorTiket: tiket,
      tanggalPengajuan: tglNow,
      status: 'Menunggu Verifikasi',
      stepNumber: 2,
      totalDokumen: 0,
      kelengkapanPersen: progress.percentage,
      kelengkapanCompleted: progress.completed,
      kelengkapanTotal: progress.total,
      catatan: newSub.catatan,
      petugasVerifikator: undefined,
      estimasiTerbit: est.estimasiDate,
      estimasiHariLagi: est.estimasiText,
    });
    setTotalAnggota(newSub.ketuaUmum ? 1 : 0);
    setHasSubmission(true);
    showToast(`Ormas "${newSub.namaOrganisasi}" terdaftar (${tiket}).`);
  };

  const handleCopyTicket = () => {
    if (!submission.nomorTiket || submission.nomorTiket === '-') return;
    navigator.clipboard.writeText(submission.nomorTiket);
    setCopiedTicket(true);
    setTimeout(() => setCopiedTicket(false), 2000);
  };

  const handleExportCsv = () => {
    if (!hasSubmission) return;
    const headers = ['Nomor Tiket', 'Nama Organisasi', 'Singkatan', 'Jenis', 'Tanggal', 'Status', 'Estimasi'];
    const rows = [[submission.nomorTiket, submission.namaOrmas, submission.singkatan || '-', submission.jenisOrmas, submission.tanggalPengajuan, submission.status, submission.estimasiTerbit]];
    const safeTicket = submission.nomorTiket.replace(/[^a-zA-Z0-9_-]/g, '_');
    exportToCsv(`Tanda_Terima_${safeTicket}`, headers, rows);
  };

  if (isLoading) {
    return <OrmasDashboardLoading />;
  }

  return (
    <div className="space-y-6">
      {/* Apple Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight truncate">
            {hasSubmission ? submission.namaOrmas : `Halo, ${currentUser?.nama || 'Pemohon'}`}
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            {hasSubmission
              ? `${submission.jenisOrmas} · Tiket ${submission.nomorTiket}`
              : 'Daftarkan organisasi Anda untuk memulai pengajuan pendaftaran di Bakesbangpol Mimika.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasSubmission ? (
            <>
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="px-4 py-2 rounded-full text-[13px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors cursor-pointer"
              >
                Tanda Terima
              </button>
              <Link
                href="/dashboard-ormas/kegiatan"
                className="px-4 py-2 rounded-full text-[13px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors"
              >
                Laporan Kegiatan
              </Link>
              <Link
                href="/dashboard-ormas/organisasi"
                className="px-4 py-2 rounded-full text-[13px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors"
              >
                Kelola Berkas
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard-ormas/panduan"
                className="px-4 py-2 rounded-full text-[13px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors"
              >
                Panduan Pendaftaran
              </Link>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2 rounded-full text-[13px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors cursor-pointer"
              >
                + Daftarkan Ormas
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Compact Apple KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col justify-between">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Status Pengajuan
          </span>
          <div className="mt-2.5">
            {hasSubmission ? (
              <TableBadge status={submission.status} />
            ) : (
              <p className="text-[20px] font-semibold text-[#1D1D1F] dark:text-white leading-none">
                Belum Diajukan
              </p>
            )}
          </div>
          <p className="mt-2.5 text-[11px] text-[#86868B] dark:text-[#8E8E93] flex items-center gap-1.5">
            <span className="truncate">{hasSubmission ? `Tahap ${submission.stepNumber || 1} dari 4` : 'Siap diajukan'}</span>
            {hasSubmission && (
              <button
                type="button"
                onClick={handleCopyTicket}
                className="text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0 cursor-pointer"
              >
                {copiedTicket ? 'Disalin' : 'Salin Tiket'}
              </button>
            )}
          </p>
        </div>

        <Link
          href="/dashboard-ormas/organisasi?tab=dokumen"
          className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16] transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Progres Kelengkapan
            </span>
            <span className="text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tabular-nums">
              {submission.totalDokumen}/8 Dok
            </span>
          </div>
          <p className="mt-2.5 text-[28px] sm:text-[32px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {submission.kelengkapanPersen}%
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93] tabular-nums">
            {submission.kelengkapanCompleted}/{submission.kelengkapanTotal} komponen lengkap
          </p>
        </Link>

        <Link
          href="/dashboard-ormas/organisasi?tab=pengurus"
          className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16] transition-colors flex flex-col justify-between"
        >
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Pengurus &amp; Anggota
          </span>
          <p className="mt-2.5 text-[28px] sm:text-[32px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tracking-[-0.03em] tabular-nums leading-none">
            {totalAnggota}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
            {totalAnggota > 0 ? 'Terdaftar di struktur' : 'Tambahkan pengurus'}
          </p>
        </Link>

        <Link
          href="/dashboard-ormas/kalender"
          className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16] transition-colors flex flex-col justify-between"
        >
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Perkiraan Selesai
          </span>
          <p className="mt-2.5 text-[20px] sm:text-[22px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.02em] leading-tight truncate">
            {submission.estimasiTerbit}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93] truncate">
            {submission.estimasiHariLagi}
          </p>
        </Link>
      </div>

      {/* Tahapan Verifikasi Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Tahapan Pendaftaran Organisasi
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Alur verifikasi Badan Kesbangpol Kabupaten Mimika.
            </p>
          </div>
          <Link
            href="/dashboard-ormas/layanan"
            className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline self-start sm:self-auto"
          >
            Ajukan Konsultasi &amp; Pengaduan &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {INITIAL_TIMELINE_STEPS.map((step) => {
            const stepNum = step.stepNumber;
            let isDone = false;
            let isCurrent = false;
            let isAlert = false;
            let statusText = 'Menunggu';

            if (!hasSubmission) {
              if (stepNum === 1) {
                isCurrent = true;
                statusText = 'Siap Diisi';
              }
            } else if (submission.status === 'Disetujui') {
              isDone = true;
              statusText = 'Selesai';
            } else if (submission.status === 'Ditolak' || submission.status === 'Perlu Perbaikan') {
              if (stepNum === 1) {
                isAlert = true;
                statusText = submission.status;
              }
            } else if (stepNum < submission.stepNumber) {
              isDone = true;
              statusText = 'Selesai';
            } else if (stepNum === submission.stepNumber) {
              isCurrent = true;
              statusText = 'Berjalan';
            }

            return (
              <div
                key={step.stepNumber}
                className={`p-4 rounded-xl border transition-colors ${
                  isDone
                    ? 'bg-[#34C759]/[0.06] border-[#34C759]/25'
                    : isAlert
                    ? 'bg-[#FF3B30]/[0.06] border-[#FF3B30]/25'
                    : isCurrent
                    ? 'bg-[#0071E3]/[0.06] border-[#0071E3]/30'
                    : 'bg-[#F5F5F7]/70 dark:bg-white/[0.03] border-black/[0.04] dark:border-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                      isDone
                        ? 'bg-[#34C759] text-white'
                        : isAlert
                        ? 'bg-[#FF3B30] text-white'
                        : isCurrent
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-black/[0.08] dark:bg-white/[0.1] text-[#6E6E73] dark:text-[#98989D]'
                    }`}
                  >
                    {isDone ? '✓' : step.stepNumber}
                  </span>
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                    {statusText}
                  </span>
                </div>

                <h3 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                  {step.title}
                </h3>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mt-1 leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Concise Verifier Note Strip */}
        <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]">
          <p className="text-[#424245] dark:text-[#E5E5EA]">
            <strong className="font-medium text-[#1D1D1F] dark:text-white">Catatan Petugas:</strong>{' '}
            {submission.catatan && submission.catatan.trim()
              ? submission.catatan
              : hasSubmission
              ? 'Berkas pengajuan telah diterima dan sedang ditinjau oleh tim verifikator Bakesbangpol Mimika.'
              : 'Klik "Daftarkan Ormas" untuk mulai mengisi data organisasi Anda.'}
          </p>
          <Link
            href="/dashboard-ormas/organisasi"
            className="font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0"
          >
            Buka Organisasi &rarr;
          </Link>
        </div>
      </div>

      {/* Kartu QR Verifikasi Digital Organisasi */}
      {hasSubmission && submission.ormasId && (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="p-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] shrink-0">
              <QrCodeSvg value={buildOrmasQrUrl(submission.ormasId)} size={88} />
            </div>
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF]">
                Kartu Verifikasi Digital
              </span>
              <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white truncate">
                QR Profil Publik {submission.namaOrmas}
              </h2>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                Dapat dipindai instansi atau masyarakat untuk memverifikasi status pendaftaran organisasi secara daring.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/verifikasi/${submission.ormasId}`}
              target="_blank"
              className="px-4 py-2 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors"
            >
              Buka Verifikasi QR &#8599;
            </Link>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal (AppleModal) */}
      <AppleModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        title="Bukti Tanda Terima Pendaftaran"
        subtitle="Badan Kesatuan Bangsa dan Politik Kabupaten Mimika"
        maxWidth="lg"
        footer={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={() => printBuktiTandaTerimaPdf(submission)}
              className={APPLE_MODAL_BTN_PRIMARY}
            >
              Cetak / PDF
            </button>
          </>
        }
      >
        <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.05] space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Logo Mimika"
              width={44}
              height={44}
              className="h-11 w-auto object-contain shrink-0"
            />
            <div>
              <p className="text-[11px] font-medium text-[#86868B]">Pemerintah Kabupaten Mimika</p>
              <p className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
                Badan Kesatuan Bangsa dan Politik
              </p>
              <p className="text-[11px] font-mono text-[#0071E3] dark:text-[#0A84FF] mt-0.5">
                Tiket: {submission.nomorTiket}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
            <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E]">
              <span className="text-[11px] text-[#86868B] block">Nama Organisasi</span>
              <p className="font-semibold text-[#1D1D1F] dark:text-white mt-0.5">{submission.namaOrmas}</p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E]">
              <span className="text-[11px] text-[#86868B] block">Jenis Organisasi</span>
              <p className="font-semibold text-[#1D1D1F] dark:text-white mt-0.5">{submission.jenisOrmas}</p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E]">
              <span className="text-[11px] text-[#86868B] block">Tanggal Pengajuan</span>
              <p className="font-semibold text-[#1D1D1F] dark:text-white mt-0.5">{submission.tanggalPengajuan}</p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E]">
              <span className="text-[11px] text-[#86868B] block">Status Verifikasi</span>
              <p className="font-semibold text-[#0071E3] dark:text-[#0A84FF] mt-0.5">{submission.status}</p>
            </div>
          </div>
        </div>
      </AppleModal>

      <OrmasSubmissionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleSubmissionSuccess}
      />

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

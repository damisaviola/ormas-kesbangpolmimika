'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
import {
  OrmasCalendarItem,
  calculateExpiryStatus,
  mapRegisteredOrmasToCalendarItem,
} from '@/data/ormas-calendar-data';
import { RegisteredOrmas } from '@/types/dashboard';

export default function OrmasKalenderPage() {
  const [activeOrmas, setActiveOrmas] = useState<OrmasCalendarItem | null>(null);
  const [reminderDays, setReminderDays] = useState(60);
  const [isLoading, setIsLoading] = useState(true);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    let active = true;
    const raw = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
    const session = raw ? JSON.parse(raw) : null;
    const params = new URLSearchParams();
    if (session?.id) params.set('userId', session.id);
    if (session?.email) params.set('email', session.email);

    Promise.all([
      fetch(`/api/ormas?${params.toString()}`, { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/pengaturan', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([ormasJson, settingsJson]) => {
        if (!active) return;
        if (ormasJson.success && Array.isArray(ormasJson.data) && ormasJson.data.length > 0) {
          const first = (ormasJson.data as RegisteredOrmas[])[0];
          setActiveOrmas(mapRegisteredOrmasToCalendarItem(first));
        }
        if (settingsJson.success && settingsJson.data?.batasPengingatHari) {
          setReminderDays(Number(settingsJson.data.batasPengingatHari));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const expiryCalc = useMemo(() => {
    if (!activeOrmas?.tanggalKadaluarsa) return null;
    return calculateExpiryStatus(activeOrmas.tanggalKadaluarsa);
  }, [activeOrmas]);

  const timelineStats = useMemo(() => {
    if (!activeOrmas) return null;
    const start = new Date(activeOrmas.tanggalMulai);
    const end = new Date(activeOrmas.tanggalKadaluarsa);
    const now = new Date();
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    now.setHours(0, 0, 0, 0);

    const totalMs = Math.max(1, end.getTime() - start.getTime());
    const elapsedMs = Math.min(totalMs, Math.max(0, now.getTime() - start.getTime()));
    const elapsedPercent = Math.round((elapsedMs / totalMs) * 100);

    const renewalDate = new Date(end);
    renewalDate.setDate(renewalDate.getDate() - reminderDays);

    return {
      start,
      end,
      renewalDate,
      elapsedPercent,
      totalDays: Math.round(totalMs / (1000 * 60 * 60 * 24)),
    };
  }, [activeOrmas, reminderDays]);

  if (isLoading) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-center text-[13px] text-[#86868B]">
        Memuat status masa berlaku organisasi...
      </div>
    );
  }

  if (!activeOrmas || !expiryCalc || !timelineStats) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-center space-y-3">
        <h2 className="text-[17px] font-semibold text-[#1D1D1F] dark:text-white">
          Belum Ada Organisasi Terdaftar
        </h2>
        <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
          Pemantauan masa berlaku otomatis aktif setelah organisasi Anda didaftarkan melalui dashboard.
        </p>
        <div className="pt-1">
          <Link
            href="/dashboard-ormas"
            className="inline-flex items-center px-5 py-2 bg-[#0071E3] hover:bg-[#0077ED] text-white rounded-full text-[13px] font-medium transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const formatDateId = (d: Date) =>
    d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="space-y-5 pb-10">
      {/* Apple Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Masa Berlaku Pendaftaran
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Ringkasan tanggal terbit, batas akhir berlaku, dan jadwal pengajuan perpanjangan berkas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowDetailModal(true)}
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors cursor-pointer"
          >
            Detail Surat
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors cursor-pointer"
          >
            Cetak
          </button>
          <Link
            href="/dashboard-ormas/organisasi"
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors"
          >
            Kelola Berkas
          </Link>
        </div>
      </div>

      {/* Main Countdown & Timeline Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div>
            <p className="text-[11px] font-mono text-[#86868B]">{activeOrmas.nomorSk}</p>
            <h2 className="text-[18px] font-semibold text-[#1D1D1F] dark:text-white mt-0.5">
              {activeOrmas.namaOrmas} {activeOrmas.singkatan ? `(${activeOrmas.singkatan})` : ''}
            </h2>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Ketua: {activeOrmas.ketuaUmum} &middot; Distrik {activeOrmas.distrik}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium self-start sm:self-auto ${
              expiryCalc.status === 'kadaluarsa'
                ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]'
                : expiryCalc.status === 'segera_berakhir'
                ? 'bg-[#FF9F0A]/15 text-[#B26A00] dark:text-[#FFB340]'
                : 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                expiryCalc.status === 'kadaluarsa'
                  ? 'bg-[#FF3B30]'
                  : expiryCalc.status === 'segera_berakhir'
                  ? 'bg-[#FF9F0A]'
                  : 'bg-[#34C759]'
              }`}
            />
            {expiryCalc.statusLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-[12px]">
          <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Tanggal Terbit</span>
            <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white mt-1">
              {formatDateId(timelineStats.start)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Jatuh Tempo</span>
            <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white mt-1">
              {formatDateId(timelineStats.end)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Sisa Masa Berlaku</span>
            <p
              className={`text-[15px] font-semibold mt-1 ${
                expiryCalc.status === 'kadaluarsa'
                  ? 'text-[#D70015] dark:text-[#FF6961]'
                  : expiryCalc.status === 'segera_berakhir'
                  ? 'text-[#B26A00] dark:text-[#FFB340]'
                  : 'text-[#0071E3] dark:text-[#0A84FF]'
              }`}
            >
              {expiryCalc.message}
            </p>
          </div>
        </div>

        {/* Validity Progress Timeline */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-[#6E6E73] dark:text-[#98989D]">
              Progres Masa Berlaku ({activeOrmas.masaBerlakuTahun} tahun)
            </span>
            <span className="font-mono font-semibold text-[#1D1D1F] dark:text-white tabular-nums">
              {timelineStats.elapsedPercent}% terlewati
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                expiryCalc.status === 'kadaluarsa'
                  ? 'bg-[#FF3B30]'
                  : expiryCalc.status === 'segera_berakhir'
                  ? 'bg-[#FF9F0A]'
                  : 'bg-[#34C759]'
              }`}
              style={{ width: `${timelineStats.elapsedPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#86868B]">
            <span>Mulai: {formatDateId(timelineStats.start)}</span>
            <span>Mulai Perpanjangan (H-{reminderDays}): {formatDateId(timelineStats.renewalDate)}</span>
            <span>Berakhir: {formatDateId(timelineStats.end)}</span>
          </div>
        </div>

        {/* Renewal Guidance */}
        <div
          className={`p-4 rounded-xl text-[12.5px] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            expiryCalc.status === 'kadaluarsa'
              ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
              : expiryCalc.status === 'segera_berakhir'
              ? 'bg-[#FF9F0A]/12 text-[#B26A00] dark:text-[#FFB340]'
              : 'bg-[#F5F5F7] dark:bg-white/[0.05] text-[#424245] dark:text-[#E5E5EA]'
          }`}
        >
          <div>
            <p className="font-semibold">
              {expiryCalc.status === 'kadaluarsa'
                ? 'Masa berlaku organisasi Anda telah berakhir.'
                : expiryCalc.status === 'segera_berakhir'
                ? 'Waktunya mempersiapkan berkas perpanjangan.'
                : 'Masa berlaku masih aktif dan terpantau.'}
            </p>
            <p className="text-[12px] opacity-90 mt-0.5">
              Pengajuan perpanjangan disarankan dilakukan paling lambat{' '}
              <strong>{formatDateId(timelineStats.renewalDate)}</strong> ({reminderDays} hari sebelum jatuh tempo) melalui pembaruan dokumen &amp; kepengurusan.
            </p>
          </div>
          <Link
            href="/dashboard-ormas/layanan"
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] shrink-0 self-start sm:self-auto"
          >
            Konsultasi Perpanjangan
          </Link>
        </div>
      </div>

      <AppleModal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={activeOrmas.namaOrmas}
        subtitle={`${activeOrmas.jenisOrmas} · ${activeOrmas.nomorSk}`}
        maxWidth="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Cetak
            </button>
            <button
              type="button"
              onClick={() => setShowDetailModal(false)}
              className={APPLE_MODAL_BTN_PRIMARY}
            >
              Tutup
            </button>
          </>
        }
      >
        <dl className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-[12.5px]">
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-[#86868B]">Status Masa Berlaku</dt>
            <dd className="font-medium text-[#1D1D1F] dark:text-white">{expiryCalc.message}</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-[#86868B]">Ketua Umum</dt>
            <dd className="font-medium text-[#1D1D1F] dark:text-white">{activeOrmas.ketuaUmum}</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-[#86868B]">Distrik</dt>
            <dd className="text-[#1D1D1F] dark:text-white">Distrik {activeOrmas.distrik}</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-[#86868B]">Alamat</dt>
            <dd className="text-right text-[#1D1D1F] dark:text-white">{activeOrmas.alamat}</dd>
          </div>
        </dl>
      </AppleModal>
    </div>
  );
}

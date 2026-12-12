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

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const DAYS_OF_WEEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export default function OrmasKalenderPage() {
  const [activeOrmas, setActiveOrmas] = useState<OrmasCalendarItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    let active = true;
    const raw = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
    const session = raw ? JSON.parse(raw) : null;
    const params = new URLSearchParams();
    if (session?.id) params.set('userId', session.id);
    if (session?.email) params.set('email', session.email);

    fetch(`/api/ormas?${params.toString()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.success || !Array.isArray(json.data) || json.data.length === 0) {
          return;
        }
        const first = (json.data as RegisteredOrmas[])[0];
        setActiveOrmas(mapRegisteredOrmasToCalendarItem(first));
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

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const startingDayIndex = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  if (isLoading) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-center text-[13px] text-[#86868B]">
        Memuat jadwal masa berlaku organisasi...
      </div>
    );
  }

  if (!activeOrmas || !expiryCalc) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-center space-y-3">
        <h2 className="text-[17px] font-semibold text-[#1D1D1F] dark:text-white">
          Belum Ada Organisasi Terdaftar
        </h2>
        <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
          Jadwal masa berlaku otomatis aktif setelah organisasi Anda didaftarkan melalui dashboard.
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

  const startDate = new Date(activeOrmas.tanggalMulai);
  const expiryDate = new Date(activeOrmas.tanggalKadaluarsa);
  const today = new Date();
  const isStartMonth = startDate.getFullYear() === year && startDate.getMonth() === month;
  const isExpiryMonth = expiryDate.getFullYear() === year && expiryDate.getMonth() === month;

  return (
    <div className="space-y-5 pb-10">
      {/* Apple Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Jadwal Masa Berlaku
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Pemantauan tanggal terbit dan batas akhir perpanjangan masa berlaku.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowDetailModal(true)}
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors cursor-pointer"
          >
            Detail Masa Berlaku
          </button>
          <Link
            href="/dashboard-ormas/organisasi"
            className="px-4 py-2 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors"
          >
            Kelola Berkas
          </Link>
        </div>
      </div>

      {/* Summary Apple Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 space-y-5">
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
          <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Tanggal Terbit</span>
            <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white mt-1">
              {startDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Jatuh Tempo</span>
            <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white mt-1">
              {expiryDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
            <span className="text-[#86868B] block">Sisa Masa Berlaku</span>
            <p className="text-[15px] font-semibold text-[#0071E3] dark:text-[#0A84FF] mt-1">
              {expiryCalc.message}
            </p>
          </div>
        </div>
      </div>

      {/* Apple Monthly Calendar Grid */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white">
            {MONTH_NAMES[month]} {year}
          </h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
              className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Bulan Sebelumnya"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() => setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))}
              className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF] cursor-pointer"
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
              className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Bulan Berikutnya"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[#86868B] uppercase">
          {DAYS_OF_WEEK.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: startingDayIndex }).map((_, i) => (
            <div key={`empty-${i}`} className="min-h-[68px] rounded-xl bg-[#F5F5F7]/50 dark:bg-white/[0.02]" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const isToday =
              today.getFullYear() === year && today.getMonth() === month && today.getDate() === dayNum;
            const isStartDay = isStartMonth && startDate.getDate() === dayNum;
            const isExpiryDay = isExpiryMonth && expiryDate.getDate() === dayNum;

            return (
              <div
                key={dayNum}
                className={`min-h-[68px] sm:min-h-[78px] p-2 rounded-xl border flex flex-col justify-between transition-colors ${
                  isExpiryDay
                    ? 'bg-[#FF3B30]/[0.08] border-[#FF3B30]/35'
                    : isStartDay
                    ? 'bg-[#0071E3]/[0.08] border-[#0071E3]/35'
                    : isToday
                    ? 'bg-[#FF9F0A]/[0.08] border-[#FF9F0A]/35'
                    : 'bg-[#F5F5F7]/60 dark:bg-white/[0.03] border-black/[0.04] dark:border-white/[0.05]'
                }`}
              >
                <span
                  className={`text-[12px] font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                    isExpiryDay
                      ? 'bg-[#FF3B30] text-white'
                      : isStartDay
                      ? 'bg-[#0071E3] text-white'
                      : isToday
                      ? 'bg-[#FF9F0A] text-white'
                      : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                  }`}
                >
                  {dayNum}
                </span>

                {(isStartDay || isExpiryDay) && (
                  <span className="text-[10px] font-medium truncate text-[#1D1D1F] dark:text-white">
                    {isExpiryDay ? 'Batas Akhir' : 'Tanggal Terbit'}
                  </span>
                )}
              </div>
            );
          })}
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

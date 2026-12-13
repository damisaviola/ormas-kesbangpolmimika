'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { RegisteredOrmas } from '@/types/dashboard';
import { fetchOrmasListWithFallback } from '@/data/offline-preview-ormas';
import { resolveDistrictInfo } from '@/lib/menosidak';

interface DistrictSummaryItem {
  label: string;
  count: number;
}

interface DashboardSummary {
  totalOrmas: number;
  verifiedCount: number;
  inProcessCount: number;
  incompleteCount: number;
  distrikBreakdown: DistrictSummaryItem[];
}

interface QuickAccessItem {
  label: string;
  caption: string;
  href: string;
  icon: React.ReactNode;
}

const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
  {
    label: 'Pengajuan',
    caption: 'Verifikasi berkas masuk',
    href: '/dashboard/pengajuan',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    label: 'Organisasi',
    caption: 'Direktori seluruh Ormas',
    href: '/dashboard/organisasi',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: 'Pemutakhiran',
    caption: 'Kelengkapan & masa berlaku',
    href: '/dashboard/organisasi?view=pemutakhiran',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
    ),
  },
  {
    label: 'Peta Sebaran',
    caption: 'Distribusi tiap distrik',
    href: '/dashboard/peta',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: 'Monitoring',
    caption: 'Pemantauan lapangan',
    href: '/dashboard/monitoring',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    label: 'Cetak Laporan',
    caption: 'SKT & rekap resmi',
    href: '/dashboard/cetak',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
      </svg>
    ),
  },
];

const LATEST_UPDATES = [
  {
    title: 'Pemutakhiran data Ormas',
    description: 'Periksa kembali data kepengurusan dan sekretariat.',
    href: '/dashboard/organisasi?view=pemutakhiran',
    tag: 'Pemutakhiran',
    accentDotClass: 'bg-[#0071E3] dark:bg-[#0A84FF]',
  },
  {
    title: 'Verifikasi dokumen',
    description: 'Lengkapi dokumen organisasi yang masih kurang.',
    href: '/dashboard/pengajuan',
    tag: 'Dokumen',
    accentDotClass: 'bg-[#FF9F0A]',
  },
  {
    title: 'Monitoring Ormas',
    description: 'Lakukan pemantauan secara berkala.',
    href: '/dashboard/monitoring',
    tag: 'Evaluasi',
    accentDotClass: 'bg-[#34C759] dark:bg-[#30D158]',
  },
] as const;

function computeDashboardSummary(ormasList: RegisteredOrmas[]): DashboardSummary {
  let verifiedCount = 0;
  let inProcessCount = 0;
  let incompleteCount = 0;
  const distrikMap = new Map<string, number>();

  for (const item of ormasList) {
    const statusSkt = String(item.statusSkt || item.statusSk || '').toLowerCase();
    const isVerified = item.status === 'Resmi' || statusSkt === 'aktif' || statusSkt === 'resmi';
    const kelengkapan = item.kelengkapanPersen ?? 0;

    if (isVerified) {
      verifiedCount++;
    } else if (kelengkapan < 80 || item.kelengkapanKategori === 'Perlu Dilengkapi') {
      incompleteCount++;
    } else {
      inProcessCount++;
    }

    const districtName = resolveDistrictInfo(item.distrik).name;
    distrikMap.set(districtName, (distrikMap.get(districtName) || 0) + 1);
  }

  const distrikBreakdown = Array.from(distrikMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalOrmas: ormasList.length,
    verifiedCount,
    inProcessCount,
    incompleteCount,
    distrikBreakdown,
  };
}

function getPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export default function DashboardBerandaPage() {
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[] | null>(null);
  const [isOfflinePreview, setIsOfflinePreview] = useState(false);

  useEffect(() => {
    let isMounted = true;

    fetchOrmasListWithFallback().then((res) => {
      if (isMounted) {
        setOrmasList(res.data);
        setIsOfflinePreview(res.isOfflinePreview);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const isLoading = ormasList === null;

  const summary = useMemo<DashboardSummary>(
    () => computeDashboardSummary(ormasList || []),
    [ormasList]
  );

  const kpiCards = [
    {
      label: 'Total Ormas terdata',
      value: summary.totalOrmas,
      href: '/dashboard/organisasi',
      valueClass: 'text-[#1D1D1F] dark:text-white',
      footnote: 'Terdaftar di basis data',
      icon: (
        <svg className="h-4 w-4 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      label: 'Sudah terverifikasi',
      value: summary.verifiedCount,
      href: '/dashboard/organisasi',
      valueClass: 'text-[#1D8A38] dark:text-[#30D158]',
      footnote: `${getPercent(summary.verifiedCount, summary.totalOrmas)}% status aktif`,
      icon: (
        <svg className="h-4 w-4 text-[#1D8A38] dark:text-[#30D158]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: 'Dalam proses verifikasi',
      value: summary.inProcessCount,
      href: '/dashboard/pengajuan',
      valueClass: 'text-[#0071E3] dark:text-[#0A84FF]',
      footnote: 'Menunggu pemeriksaan petugas',
      icon: (
        <svg className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: 'Data belum lengkap',
      value: summary.incompleteCount,
      href: '/dashboard/organisasi?view=pemutakhiran',
      valueClass: 'text-[#B26A00] dark:text-[#FFB340]',
      footnote: 'Perlu pemutakhiran berkas',
      icon: (
        <svg className="h-4 w-4 text-[#B26A00] dark:text-[#FFB340]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
    },
  ];

  const statusBreakdown = [
    {
      label: 'Terverifikasi',
      count: summary.verifiedCount,
      percent: getPercent(summary.verifiedCount, summary.totalOrmas),
      dotClass: 'bg-[#34C759] dark:bg-[#30D158]',
      barClass: 'bg-[#34C759] dark:bg-[#30D158]',
    },
    {
      label: 'Dalam Proses',
      count: summary.inProcessCount,
      percent: getPercent(summary.inProcessCount, summary.totalOrmas),
      dotClass: 'bg-[#0071E3] dark:bg-[#0A84FF]',
      barClass: 'bg-[#0071E3] dark:bg-[#0A84FF]',
    },
    {
      label: 'Belum Lengkap',
      count: summary.incompleteCount,
      percent: getPercent(summary.incompleteCount, summary.totalOrmas),
      dotClass: 'bg-[#FF9F0A]',
      barClass: 'bg-[#FF9F0A]',
    },
  ];

  const maxDistrictCount = summary.distrikBreakdown[0]?.count || 1;

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Institutional Editorial Header */}
      <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
              </span>
              {isOfflinePreview && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F7] dark:bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF9F0A]" />
                  Mode Pratinjau Lokal
                </span>
              )}
            </div>

            <h1 className="font-heading text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#1D1D1F] dark:text-white leading-tight">
              Selamat Datang di MENO SIDAK KANDA
            </h1>

            <p className="text-[13.5px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed max-w-2xl">
              Sistem pengelolaan data Ormas yang lengkap, akurat, mutakhir, dan terintegrasi.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/70 dark:bg-white/[0.04] p-2">
              <Image
                src="/assets/pic/logo_kabupatenmimika_removebg.png"
                alt="Lambang Kabupaten Mimika"
                width={36}
                height={36}
                className="h-8 w-8 object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Hairline KPI Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="min-w-0 overflow-hidden group rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 hover:border-black/[0.14] dark:hover:border-white/[0.18] transition-colors flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <span className="text-[12.5px] font-medium text-[#6E6E73] dark:text-[#98989D] leading-snug min-w-0">
                {card.label}
              </span>
              <span className="shrink-0 mt-0.5 opacity-85 group-hover:opacity-100 transition-opacity">
                {card.icon}
              </span>
            </div>

            <p
              className={`mt-3 text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${card.valueClass}`}
            >
              {isLoading ? '—' : card.value}
            </p>

            <p className="mt-2.5 text-[11.5px] text-[#86868B] dark:text-[#8E8E93] truncate">
              {card.footnote}
            </p>
          </Link>
        ))}
      </section>

      {/* Main Bento Grid: 2x2 Symmetrical Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Baris 1 Kiri: Statistik Status Data Ormas */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
              Statistik Status Data Ormas
            </h2>
            <span className="text-[12px] text-[#6E6E73] dark:text-[#98989D] tabular-nums shrink-0">
              Total data terdaftar:{' '}
              <strong className="font-semibold text-[#1D1D1F] dark:text-white">
                {isLoading ? '—' : `${summary.totalOrmas} organisasi`}
              </strong>
            </span>
          </div>

          {/* Minimal Segmented Ratio Bar */}
          <div className="mt-4 h-2 w-full rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] overflow-hidden flex gap-0.5 shrink-0">
            {!isLoading &&
              summary.totalOrmas > 0 &&
              statusBreakdown.map((item) =>
                item.count > 0 ? (
                  <div
                    key={item.label}
                    className={`h-full ${item.barClass}`}
                    style={{ width: `${(item.count / summary.totalOrmas) * 100}%` }}
                    title={`${item.label}: ${item.count} organisasi`}
                  />
                ) : null
              )}
          </div>

          {/* Clean Hairline Rows */}
          <div className="mt-4 flex-1 grid grid-rows-3 divide-y divide-black/[0.05] dark:divide-white/[0.06] min-w-0">
            {statusBreakdown.map((item) => (
              <div
                key={item.label}
                className="py-2.5 flex items-center justify-between gap-4 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${item.dotClass}`} />
                  <span className="text-[13px] font-medium text-[#1D1D1F] dark:text-white truncate">
                    {item.label}
                  </span>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-[12px] text-[#86868B] dark:text-[#8E8E93] tabular-nums w-10 text-right">
                    {isLoading ? '—' : `${item.percent}%`}
                  </span>
                  <span className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tabular-nums w-8 text-right">
                    {isLoading ? '—' : item.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Baris 1 Kanan: Akses Cepat */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
              Akses Cepat
            </h2>
            <span className="text-[12px] text-[#86868B] dark:text-[#8E8E93] shrink-0">
              Pintasan layanan
            </span>
          </div>

          <div className="mt-4 flex-1 grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
            {QUICK_ACCESS_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="min-w-0 overflow-hidden group rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/55 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.07] hover:border-black/[0.14] dark:hover:border-white/[0.18] p-3.5 transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between text-[#1D1D1F] dark:text-white">
                  <span className="text-[#6E6E73] dark:text-[#98989D] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors">
                    {item.icon}
                  </span>
                  <svg
                    className="h-3.5 w-3.5 text-[#86868B] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white leading-tight truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#86868B] dark:text-[#8E8E93] mt-0.5 truncate">
                    {item.caption}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Baris 2 Kiri: Ringkasan Sebaran Distrik */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
                Ringkasan Sebaran Distrik
              </h2>
              <p className="text-[12px] text-[#86868B] dark:text-[#8E8E93] mt-0.5 truncate">
                Sebaran organisasi per distrik di Kabupaten Mimika
              </p>
            </div>
            <Link
              href="/dashboard/peta"
              className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0 whitespace-nowrap"
            >
              Buka Peta
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-4 flex-1 space-y-2.5">
              {[1, 2, 3, 4, 5].map((row) => (
                <div
                  key={row}
                  className="h-9 rounded-lg bg-[#F5F5F7] dark:bg-white/[0.05]"
                />
              ))}
            </div>
          ) : summary.distrikBreakdown.length > 0 ? (
            <div className="mt-4 divide-y divide-black/[0.05] dark:divide-white/[0.06] min-w-0">
              {summary.distrikBreakdown.map((district) => {
                const barWidth = Math.max(8, Math.round((district.count / maxDistrictCount) * 100));
                return (
                  <div
                    key={district.label}
                    className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-4 min-w-0"
                  >
                    <span className="text-[13px] font-medium text-[#1D1D1F] dark:text-white min-w-0 flex-1 truncate">
                      {district.label}
                    </span>

                    <div className="hidden sm:flex w-32 md:w-40 shrink-0 h-1.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D1D1F]/70 dark:bg-white/60"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white tabular-nums shrink-0 w-8 text-right">
                      {district.count}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 flex-1 flex items-center justify-center py-6 text-center text-[12.5px] text-[#86868B]">
              Belum ada data sebaran distrik yang tercatat.
            </p>
          )}
        </section>

        {/* Baris 2 Kanan: Informasi Terbaru */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
                Informasi Terbaru
              </h2>
              <p className="text-[12px] text-[#86868B] dark:text-[#8E8E93] mt-0.5 truncate">
                Agenda dan tindak lanjut pengelolaan Ormas
              </p>
            </div>
            <Link
              href="/dashboard/kalender"
              className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0 whitespace-nowrap"
            >
              Lihat Jadwal
            </Link>
          </div>

          <div className="mt-4 flex-1 grid grid-rows-3 divide-y divide-black/[0.05] dark:divide-white/[0.06] min-w-0">
            {LATEST_UPDATES.map((notice) => (
              <Link
                key={notice.title}
                href={notice.href}
                className="min-w-0 group py-3 first:pt-1 last:pb-0.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${notice.accentDotClass}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors truncate">
                      {notice.title}
                    </p>
                    <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-snug">
                      {notice.description}
                    </p>
                  </div>
                </div>

                <svg
                  className="h-4 w-4 shrink-0 text-[#86868B] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

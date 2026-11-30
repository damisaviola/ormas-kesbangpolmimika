'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import { OrmasSubmission } from '@/types/dashboard';
import { getSubmissions, syncSubmissionsFromApi, subscribeToSubmissions } from '@/services/submissionStorage';

const PAGE_SIZE = 8;

const STATUS_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'menunggu', label: 'Menunggu' },
  { id: 'proses', label: 'Proses' },
  { id: 'disetujui', label: 'Disetujui' },
  { id: 'ditolak', label: 'Ditolak' },
] as const;

export default function DashboardBerandaPage() {
  const [submissions, setSubmissions] = useState<OrmasSubmission[]>(() => getSubmissions());
  const [totalOrmasCount, setTotalOrmasCount] = useState<number>(0);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    let isMounted = true;

    syncSubmissionsFromApi().then((fresh) => {
      if (isMounted && fresh && fresh.length > 0) {
        setSubmissions(fresh);
      }
    });

    fetch('/api/ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (isMounted && json.success && Array.isArray(json.data)) {
          setTotalOrmasCount(json.data.length);
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeToSubmissions((updatedList) => {
      if (isMounted) setSubmissions(updatedList);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Single-pass summary calculation for KPI cards & distribution bar
  const summary = useMemo(() => {
    let menunggu = 0;
    let proses = 0;
    let disetujui = 0;
    let ditolak = 0;

    for (const s of submissions) {
      const st = String(s.status || '').toLowerCase();
      if (st === 'menunggu' || st === 'diajukan' || st === 'disiapkan') {
        menunggu++;
      } else if (st === 'proses' || st === 'verifikasi lapangan' || st === 'lapangan') {
        proses++;
      } else if (st === 'disetujui' || st === 'resmi' || st === 'selesai' || st === 'aktif') {
        disetujui++;
      } else if (st === 'ditolak' || st === 'revisi' || st === 'ditangguhkan' || st === 'perlu_revisi') {
        ditolak++;
      }
    }

    const masuk = menunggu + proses;
    const totalSub = submissions.length;

    return {
      totalOrmas: totalOrmasCount,
      masuk,
      menunggu,
      proses,
      disetujui,
      ditolak,
      totalSub,
    };
  }, [submissions, totalOrmasCount]);

  const filteredSubmissions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return submissions.filter((item) => {
      const st = String(item.status || '').toLowerCase();

      if (selectedStatus === 'menunggu') {
        if (!(st === 'menunggu' || st === 'diajukan' || st === 'disiapkan')) return false;
      } else if (selectedStatus === 'proses') {
        if (!(st === 'proses' || st === 'verifikasi lapangan' || st === 'lapangan')) return false;
      } else if (selectedStatus === 'disetujui') {
        if (!(st === 'disetujui' || st === 'resmi' || st === 'selesai' || st === 'aktif')) return false;
      } else if (selectedStatus === 'ditolak') {
        if (!(st === 'ditolak' || st === 'revisi' || st === 'ditangguhkan' || st === 'perlu_revisi')) return false;
      }

      if (!q) return true;

      const tiket = 'nomorTiket' in item && typeof (item as { nomorTiket?: unknown }).nomorTiket === 'string'
        ? (item as { nomorTiket: string }).nomorTiket
        : undefined;

      return (
        (item.namaOrmas && item.namaOrmas.toLowerCase().includes(q)) ||
        (item.singkatan && item.singkatan.toLowerCase().includes(q)) ||
        (item.id && item.id.toLowerCase().includes(q)) ||
        (item.nomorRegistrasi && item.nomorRegistrasi.toLowerCase().includes(q)) ||
        (item.ketuaUmum && item.ketuaUmum.toLowerCase().includes(q)) ||
        (item.jenisOrmas && item.jenisOrmas.toLowerCase().includes(q)) ||
        (item.alamat && item.alamat.toLowerCase().includes(q)) ||
        (item.distrik && item.distrik.toLowerCase().includes(q)) ||
        (item.email && item.email.toLowerCase().includes(q)) ||
        (item.pendaftar && item.pendaftar.toLowerCase().includes(q)) ||
        (tiket && tiket.toLowerCase().includes(q))
      );
    });
  }, [submissions, selectedStatus, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSubmissions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSubmissions.slice(start, start + PAGE_SIZE);
  }, [filteredSubmissions, safePage]);

  const handleStatusChange = (statusId: string) => {
    setSelectedStatus(statusId);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const totalSafe = summary.totalSub > 0 ? summary.totalSub : 1;

  return (
    <div className="space-y-6">
      {/* Editorial Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Beranda Administrator
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Ringkasan layanan registrasi SKT dan direktori Ormas Badan Kesbangpol Mimika.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/dashboard/organisasi"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] transition-colors"
          >
            Direktori Ormas
          </Link>
          <Link
            href="/dashboard/pengajuan"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF] text-white transition-colors"
          >
            <span>Verifikasi Pengajuan</span>
            {summary.masuk > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-white/20 text-white tabular-nums leading-none">
                {summary.masuk}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* 4 Bento Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Card 1: Total Ormas */}
        <Link
          href="/dashboard/organisasi"
          className="group p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Total Ormas
            </span>
            <span className="w-7 h-7 rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-[28px] sm:text-[32px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {summary.totalOrmas}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93] flex items-center justify-between">
            <span>Terdaftar di Kesbangpol</span>
            <span className="text-[#0071E3] dark:text-[#0A84FF] opacity-0 group-hover:opacity-100 transition-opacity">Lihat →</span>
          </p>
        </Link>

        {/* Card 2: Pengajuan Masuk */}
        <button
          type="button"
          onClick={() => handleStatusChange(selectedStatus === 'menunggu' ? 'all' : 'menunggu')}
          className={`text-left p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between cursor-pointer ${
            selectedStatus === 'menunggu'
              ? 'border-[#FF9F0A]/60 ring-1 ring-[#FF9F0A]/30'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Pengajuan Masuk
            </span>
            <span className="w-7 h-7 rounded-full bg-[#FF9F0A]/12 text-[#B26A00] dark:text-[#FFB340] flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-[28px] sm:text-[32px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {summary.masuk}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
            Menunggu &amp; sedang diproses
          </p>
        </button>

        {/* Card 3: Disetujui */}
        <button
          type="button"
          onClick={() => handleStatusChange(selectedStatus === 'disetujui' ? 'all' : 'disetujui')}
          className={`text-left p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between cursor-pointer ${
            selectedStatus === 'disetujui'
              ? 'border-[#34C759]/60 ring-1 ring-[#34C759]/30'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Disetujui
            </span>
            <span className="w-7 h-7 rounded-full bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158] flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-[28px] sm:text-[32px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {summary.disetujui}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
            SKT aktif &amp; terverifikasi
          </p>
        </button>

        {/* Card 4: Revisi / Ditolak */}
        <button
          type="button"
          onClick={() => handleStatusChange(selectedStatus === 'ditolak' ? 'all' : 'ditolak')}
          className={`text-left p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between cursor-pointer ${
            selectedStatus === 'ditolak'
              ? 'border-[#FF3B30]/60 ring-1 ring-[#FF3B30]/30'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Revisi / Ditolak
            </span>
            <span className="w-7 h-7 rounded-full bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961] flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-[28px] sm:text-[32px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {summary.ditolak}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
            Perlu perbaikan berkas
          </p>
        </button>
      </div>

      {/* Apple Storage-style Lightweight Distribution Bar */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white">
              Distribusi Status Verifikasi
            </span>
            <span className="text-[11px] text-[#86868B] tabular-nums">
              ({summary.totalSub} pengajuan)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759]" />
              Disetujui ({summary.disetujui})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0071E3] dark:bg-[#0A84FF]" />
              Menunggu ({summary.menunggu})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
              Proses ({summary.proses})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF3B30]" />
              Revisi/Ditolak ({summary.ditolak})
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden flex gap-0.5">
          {summary.totalSub > 0 ? (
            <>
              {summary.disetujui > 0 && (
                <div
                  className="h-full bg-[#34C759] dark:bg-[#30D158] first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(summary.disetujui / totalSafe) * 100}%` }}
                />
              )}
              {summary.menunggu > 0 && (
                <div
                  className="h-full bg-[#0071E3] dark:bg-[#0A84FF] first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(summary.menunggu / totalSafe) * 100}%` }}
                />
              )}
              {summary.proses > 0 && (
                <div
                  className="h-full bg-[#FF9F0A] first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(summary.proses / totalSafe) * 100}%` }}
                />
              )}
              {summary.ditolak > 0 && (
                <div
                  className="h-full bg-[#FF3B30] dark:bg-[#FF453A] first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(summary.ditolak / totalSafe) * 100}%` }}
                />
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Recent Submissions Table Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Card Header: Title + Search */}
        <div className="p-4 sm:px-5 sm:py-4 border-b border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.01em]">
              Pengajuan Pendaftaran Terbaru
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Daftar Ormas yang mengajukan pendaftaran SKT di Kesbangpol Mimika.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <svg
              className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-2.5 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Cari nama Ormas, ID, ketua..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="absolute right-3 top-1.5 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white text-sm leading-none cursor-pointer"
                title="Hapus pencarian"
              >
                &times;
              </button>
            )}
          </div>
        </div>

        {/* Apple Segmented Control Filter Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-black/[0.05] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] overflow-x-auto max-w-full">
            {STATUS_TABS.map((tab) => {
              const isActive = selectedStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleStatusChange(tab.id)}
                  className={`px-3 py-1 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[12px] text-[#86868B] tabular-nums">
            {searchTerm ? (
              <>
                <span>
                  Hasil &ldquo;<strong className="text-[#1D1D1F] dark:text-white">{searchTerm}</strong>&rdquo; ({filteredSubmissions.length})
                </span>
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="text-[#0071E3] dark:text-[#0A84FF] hover:underline font-medium cursor-pointer"
                >
                  Reset
                </button>
              </>
            ) : (
              <span>{filteredSubmissions.length} data</span>
            )}
          </div>
        </div>

        {/* Clean Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium text-[11px] uppercase tracking-wider border-b border-black/[0.05] dark:border-white/[0.06]">
              <tr>
                <th className="py-3 px-4 sm:px-5 font-medium">No. ID</th>
                <th className="py-3 px-4 font-medium">Nama Ormas</th>
                <th className="py-3 px-4 font-medium">Jenis</th>
                <th className="py-3 px-4 font-medium">Progres Berkas</th>
                <th className="py-3 px-4 font-medium">Tgl Pengajuan</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 sm:px-5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05] text-[13px]">
              {paginatedSubmissions.length > 0 ? (
                paginatedSubmissions.map((item) => {
                  const pct = item.kelengkapanPersen ?? 0;
                  const docs = item.totalDokumen ?? 0;
                  const anggota = item.totalAnggota ?? 0;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4 sm:px-5 font-mono text-[12px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-[#1D1D1F] dark:text-white">
                            {item.namaOrmas}
                          </span>
                          {item.singkatan && (
                            <span className="text-[12px] text-[#86868B]">
                              ({item.singkatan})
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#86868B] mt-0.5">
                          Ketua: {item.ketuaUmum}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {item.jenisOrmas}
                      </td>
                      <td className="py-3.5 px-4 min-w-[155px]">
                        <div className="flex items-center justify-between text-[11px] mb-1.5">
                          <span className="font-medium text-[#1D1D1F] dark:text-white tabular-nums">
                            {pct}%
                          </span>
                          <span className="text-[#86868B] tabular-nums">
                            {docs}/8 Dok &bull; {anggota} Angg
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-black/[0.06] dark:bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 80
                                ? 'bg-[#34C759]'
                                : pct >= 40
                                ? 'bg-[#FF9F0A]'
                                : 'bg-[#0071E3] dark:bg-[#0A84FF]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {item.tanggalPengajuan}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <TableBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                        <Link
                          href={`/dashboard/pengajuan/${item.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/[0.08] dark:hover:bg-[#0A84FF]/[0.15] rounded-full transition-colors"
                        >
                          <span>Verifikasi</span>
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                          </svg>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="w-10 h-10 mx-auto rounded-full bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-[#86868B] mb-2.5">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white">
                      {searchTerm
                        ? `Tidak ada pengajuan untuk "${searchTerm}"`
                        : 'Belum ada data pengajuan pada status ini.'}
                    </p>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      {searchTerm
                        ? 'Coba kata kunci lain atau bersihkan filter pencarian.'
                        : 'Data pengajuan baru akan tampil otomatis di sini.'}
                    </p>
                    {(searchTerm || selectedStatus !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          handleSearchChange('');
                          handleStatusChange('all');
                        }}
                        className="mt-3 px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] dark:text-[#0A84FF] transition-colors cursor-pointer"
                      >
                        Reset Filter
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Clean Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 sm:px-5 py-3 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            <span className="tabular-nums">
              Halaman <strong className="text-[#1D1D1F] dark:text-white font-medium">{safePage}</strong> dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="px-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white disabled:opacity-40 hover:bg-black/[0.03] transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="px-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white disabled:opacity-40 hover:bg-black/[0.03] transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

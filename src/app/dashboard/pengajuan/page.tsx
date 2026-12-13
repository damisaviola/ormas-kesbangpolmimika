'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import { getDokumenStatusMeta, isImageDocument } from '@/lib/menosidak';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_GROUP,
} from '@/components/dashboard/AppleModal';
import PengajuanLoading from '@/app/dashboard/pengajuan/loading';
import { OrmasSubmission } from '@/types/dashboard';
import {
  syncSubmissionsFromApi,
  subscribeToSubmissions,
} from '@/services/submissionStorage';
import { exportPengajuanToExcel, printReportPdf, printBuktiTandaTerimaPdf } from '@/utils/exportUtils';

function getProgressColor(persen: number): string {
  if (persen >= 80) return 'bg-[#34C759] dark:bg-[#30D158]';
  if (persen >= 40) return 'bg-[#FF9F0A]';
  return 'bg-[#0071E3] dark:bg-[#0A84FF]';
}

export default function PengajuanPage() {
  const [submissions, setSubmissions] = useState<OrmasSubmission[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter & Search states
  const [selectedStatus, setSelectedStatusRaw] = useState<string>('all');
  const [selectedJenis, setSelectedJenisRaw] = useState<string>('all');
  const [searchTerm, setSearchTermRaw] = useState('');
  const [sortBy, setSortByRaw] = useState<'terbaru' | 'terlama' | 'nama-asc' | 'nama-desc'>('terbaru');

  // UI state: 'card' (Grid Kartu) atau 'table' (Tabel)
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [copiedTicket, setCopiedTicket] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewSubmission, setPreviewSubmission] = useState<OrmasSubmission | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPageRaw] = useState(8);

  const setSelectedStatus = (val: string) => {
    setSelectedStatusRaw(val);
    setCurrentPage(1);
  };

  const setSelectedJenis = (val: string) => {
    setSelectedJenisRaw(val);
    setCurrentPage(1);
  };

  const setSearchTerm = (val: string) => {
    setSearchTermRaw(val);
    setCurrentPage(1);
  };

  const setSortBy = (val: 'terbaru' | 'terlama' | 'nama-asc' | 'nama-desc') => {
    setSortByRaw(val);
    setCurrentPage(1);
  };

  const setItemsPerPage = (val: number) => {
    setItemsPerPageRaw(val);
    setCurrentPage(1);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopyTicket = (ticket: string) => {
    navigator.clipboard.writeText(ticket);
    setCopiedTicket(ticket);
    showToast(`Nomor Tiket ${ticket} berhasil disalin ke clipboard!`);
    setTimeout(() => setCopiedTicket(null), 2500);
  };

  const handlePrintTandaTerima = (submission: OrmasSubmission) => {
    printBuktiTandaTerimaPdf({
      nomorTiket: submission.nomorRegistrasi || submission.id,
      namaOrmas: submission.namaOrmas,
      singkatan: submission.singkatan,
      jenisOrmas: submission.jenisOrmas,
      tanggalPengajuan: submission.tanggalPengajuan,
      status: submission.status,
      alamat: submission.alamat,
      kontak: submission.telepon,
      email: submission.email || submission.pendaftarEmail,
    });
  };

  // Muat data terbaru langsung dari database MySQL
  const loadData = async (showLoadingState = true) => {
    if (showLoadingState) setIsRefreshing(true);
    try {
      const fresh = await syncSubmissionsFromApi();
      setSubmissions(fresh);
    } catch (err) {
      console.warn('Gagal memuat pengajuan:', err);
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Baca parameter pencarian dari URL jika ada
    let searchTimer: number | undefined;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('search') || params.get('q');
      if (q) {
        searchTimer = window.setTimeout(() => {
          if (isMounted) setSearchTermRaw(q);
        }, 0);
      }
    }

    // Selaraskan data fresh dari API database
    syncSubmissionsFromApi()
      .then((fresh) => {
        if (isMounted) {
          setSubmissions(fresh);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    const unsubscribe = subscribeToSubmissions((updatedList) => {
      if (isMounted) {
        setSubmissions(updatedList);
      }
    });

    return () => {
      isMounted = false;
      if (searchTimer !== undefined) window.clearTimeout(searchTimer);
      unsubscribe();
    };
  }, []);

  // Ekstraksi daftar jenis ormas unik untuk opsi filter
  const jenisList = useMemo(() => {
    const set = new Set<string>();
    submissions.forEach((s) => {
      if (s.jenisOrmas && s.jenisOrmas.trim()) {
        set.add(s.jenisOrmas.trim());
      }
    });
    return Array.from(set);
  }, [submissions]);

  // Hitung jumlah pengajuan per status (normalisasi lowercase)
  const counts = useMemo(() => {
    return {
      all: submissions.length,
      menunggu: submissions.filter((s) => {
        const st = (s.status || '').toLowerCase();
        return st === 'menunggu' || st === 'diajukan' || st === 'disiapkan';
      }).length,
      proses: submissions.filter((s) => {
        const st = (s.status || '').toLowerCase();
        return st === 'proses' || st === 'verifikasi lapangan' || st === 'lapangan';
      }).length,
      disetujui: submissions.filter((s) => {
        const st = (s.status || '').toLowerCase();
        return st === 'disetujui' || st === 'resmi' || st === 'selesai' || st === 'aktif';
      }).length,
      ditolak: submissions.filter((s) => {
        const st = (s.status || '').toLowerCase();
        return st === 'ditolak' || st === 'revisi' || st === 'perlu_revisi';
      }).length,
    };
  }, [submissions]);

  // Filter data sesuai kriteria pencarian dan filter aktif
  const filtered = useMemo(() => {
    return submissions.filter((item) => {
      const itemStatus = (item.status || '').toLowerCase();

      // Filter status
      let matchesStatus = true;
      if (selectedStatus === 'menunggu') {
        matchesStatus = itemStatus === 'menunggu' || itemStatus === 'diajukan' || itemStatus === 'disiapkan';
      } else if (selectedStatus === 'proses') {
        matchesStatus = itemStatus === 'proses' || itemStatus === 'verifikasi lapangan' || itemStatus === 'lapangan';
      } else if (selectedStatus === 'disetujui') {
        matchesStatus = itemStatus === 'disetujui' || itemStatus === 'resmi' || itemStatus === 'selesai' || itemStatus === 'aktif';
      } else if (selectedStatus === 'ditolak') {
        matchesStatus = itemStatus === 'ditolak' || itemStatus === 'revisi' || itemStatus === 'perlu_revisi';
      }

      // Filter jenis ormas
      let matchesJenis = true;
      if (selectedJenis !== 'all') {
        matchesJenis = (item.jenisOrmas || '').toLowerCase() === selectedJenis.toLowerCase();
      }

      // Pencarian kata kunci
      const searchLower = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !searchLower ||
        (item.namaOrmas && item.namaOrmas.toLowerCase().includes(searchLower)) ||
        (item.ketuaUmum && item.ketuaUmum.toLowerCase().includes(searchLower)) ||
        (item.id && item.id.toLowerCase().includes(searchLower)) ||
        (item.nomorRegistrasi && item.nomorRegistrasi.toLowerCase().includes(searchLower)) ||
        (item.alamat && item.alamat.toLowerCase().includes(searchLower)) ||
        (item.distrik && item.distrik.toLowerCase().includes(searchLower)) ||
        (item.pendaftar && item.pendaftar.toLowerCase().includes(searchLower)) ||
        (item.pendaftarEmail && item.pendaftarEmail.toLowerCase().includes(searchLower)) ||
        (item.email && item.email.toLowerCase().includes(searchLower)) ||
        (item.jenisOrmas && item.jenisOrmas.toLowerCase().includes(searchLower));

      return matchesStatus && matchesJenis && matchesSearch;
    });
  }, [submissions, selectedStatus, selectedJenis, searchTerm]);

  // Urutkan data yang sudah difilter
  const sorted = useMemo(() => {
    const list = [...filtered];
    switch (sortBy) {
      case 'terbaru':
        return list.reverse();
      case 'terlama':
        return list;
      case 'nama-asc':
        return list.sort((a, b) => (a.namaOrmas || '').localeCompare(b.namaOrmas || ''));
      case 'nama-desc':
        return list.sort((a, b) => (b.namaOrmas || '').localeCompare(a.namaOrmas || ''));
      default:
        return list;
    }
  }, [filtered, sortBy]);

  // Pagination perhitungan
  const totalItems = sorted.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sorted.slice(start, start + itemsPerPage);
  }, [sorted, currentPage, itemsPerPage]);

  const handleResetFilters = () => {
    setSelectedStatus('all');
    setSelectedJenis('all');
    setSearchTerm('');
    setSortBy('terbaru');
    setCurrentPage(1);
  };

  const handleExportExcel = () => {
    const statusDesc =
      selectedStatus === 'all' ? 'Semua Status' : `Status: ${selectedStatus.toUpperCase()}`;
    const jenisDesc = selectedJenis === 'all' ? '' : `Jenis: ${selectedJenis}`;
    const searchNote = searchTerm ? `Pencarian: "${searchTerm}"` : '';
    const filterDesc = [statusDesc, jenisDesc, searchNote].filter(Boolean).join(' | ');

    exportPengajuanToExcel(
      sorted.map((item) => ({
        nomorRegistrasi: item.nomorRegistrasi || item.id,
        namaOrmas: item.namaOrmas,
        singkatan: item.singkatan || '',
        jenisOrmas: item.jenisOrmas || '',
        ketuaUmum: item.ketuaUmum || '',
        tanggalPengajuan: item.tanggalPengajuan || '',
        kelengkapanPersen: item.kelengkapanPersen ?? 0,
        status: item.status,
        distrik: item.distrik || 'Mimika Baru',
        alamat: item.alamat || '',
        telepon: item.telepon || '',
        email: item.pendaftarEmail || item.email || '',
      })),
      filterDesc
    );
    showToast('Rekapitulasi pengajuan berhasil diekspor ke Excel (.xls)');
  };

  const handlePrintPdf = () => {
    const headers = ['No. Tiket / ID', 'Nama Organisasi', 'Jenis / Bidang', 'Ketua Umum', 'Tgl Masuk', 'Status'];
    const rows = sorted.map((item) => [
      item.nomorRegistrasi || item.id,
      item.singkatan ? `${item.namaOrmas} (${item.singkatan})` : item.namaOrmas,
      item.jenisOrmas || 'Umum',
      item.ketuaUmum || '-',
      item.tanggalPengajuan || '-',
      item.status,
    ]);

    const statusDesc = selectedStatus === 'all' ? 'Semua Status' : `Status: ${selectedStatus.toUpperCase()}`;
    const searchNote = searchTerm ? `Pencarian: "${searchTerm}"` : '';
    const filterDesc = [statusDesc, searchNote].filter(Boolean).join(' | ');

    printReportPdf({
      title: 'LAPORAN REKAPITULASI PENGAJUAN PENDAFTARAN ORMAS',
      subtitle: 'Badan Kesatuan Bangsa dan Politik Kabupaten Mimika - Provinsi Papua Tengah',
      headers,
      rows,
      keteranganFilter: filterDesc,
    });
  };

  if (isLoading) {
    return <PengajuanLoading />;
  }

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* Toast Notifikasi Mengambang */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[100] px-4 py-2.5 rounded-full bg-[#1D1D1F]/90 dark:bg-[#2C2C2E]/95 backdrop-blur-md text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] flex items-center gap-2.5 border border-white/10">
          <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
          <p className="text-[12px] font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Header Halaman Ringkas */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Verifikasi Pengajuan
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Periksa kelengkapan 8 dokumen persyaratan dan tetapkan status verifikasi organisasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => loadData(true)}
            disabled={isRefreshing}
            title="Perbarui data terbaru dari server"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] rounded-full transition-colors border border-black/[0.08] dark:border-white/[0.1] cursor-pointer disabled:opacity-50"
          >
            <svg
              className={`w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D] ${isRefreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>{isRefreshing ? 'Menyinkronkan...' : 'Muat Ulang'}</span>
          </button>

          <button
            onClick={handleExportExcel}
            title="Unduh rekapitulasi profesional ke Excel (.xls)"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/10 hover:bg-[#34C759]/15 border border-[#34C759]/25 rounded-full transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <span>Ekspor Excel</span>
          </button>

          <button
            onClick={handlePrintPdf}
            title="Cetak rekapitulasi PDF"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] rounded-full transition-colors border border-black/[0.08] dark:border-white/[0.1] cursor-pointer"
          >
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* Tab Filter Status Ringkas */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'all', label: 'Semua', count: counts.all },
          { id: 'menunggu', label: 'Menunggu Verifikasi', count: counts.menunggu },
          { id: 'proses', label: 'Sedang Diproses', count: counts.proses },
          { id: 'disetujui', label: 'Disetujui / Resmi Terdaftar', count: counts.disetujui },
          { id: 'ditolak', label: 'Revisi / Ditolak', count: counts.ditolak },
        ].map((tab) => {
          const active = selectedStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedStatus(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap border cursor-pointer ${
                active
                  ? 'bg-[#0071E3] text-white border-[#0071E3] dark:bg-[#0A84FF] dark:border-[#0A84FF]'
                  : 'bg-white dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#98989D] border-black/[0.06] dark:border-white/[0.08] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bilah Kontrol: Pencarian, Filter Kategori, Pengurutan, dan Pilihan Tampilan (Kartu/Tabel) */}
      <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Input Pencarian */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#86868B]">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Cari nama Ormas, nomor tiket, ketua umum, distrik, atau email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-10 py-2 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white text-base cursor-pointer"
                title="Hapus pencarian"
              >
                &times;
              </button>
            )}
          </div>

          {/* Grup Filter & View Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedJenis}
              onChange={(e) => setSelectedJenis(e.target.value)}
              className="text-[12px] font-medium px-3 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl border border-transparent text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 cursor-pointer"
            >
              <option value="all">Semua Jenis / Bidang</option>
              {jenisList.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'terbaru' | 'terlama' | 'nama-asc' | 'nama-desc')}
              className="text-[12px] font-medium px-3 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl border border-transparent text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 cursor-pointer"
            >
              <option value="terbaru">Terbaru Masuk</option>
              <option value="terlama">Terlama Masuk</option>
              <option value="nama-asc">Nama Ormas (A - Z)</option>
              <option value="nama-desc">Nama Ormas (Z - A)</option>
            </select>

            {/* Segmented Mode: Kartu vs Tabel */}
            <div className="flex items-center bg-[#F5F5F7] dark:bg-white/[0.07] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'card'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
                title="Tampilkan dalam bentuk Kartu"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                <span>Kartu</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
                title="Tampilkan dalam bentuk Tabel"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
                <span>Tabel</span>
              </button>
            </div>

            {(selectedStatus !== 'all' || selectedJenis !== 'all' || searchTerm) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 text-[12px] font-medium text-[#FF3B30] hover:bg-[#FF3B30]/[0.08] rounded-full transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Baris Informasi Hasil Pencarian */}
        <div className="flex flex-wrap items-center justify-between text-[12px] text-[#86868B] pt-3 border-t border-black/[0.05] dark:border-white/[0.06] gap-2">
          <div>
            Menampilkan <strong className="text-[#1D1D1F] dark:text-white font-medium">{paginatedItems.length}</strong> dari{' '}
            <strong className="text-[#1D1D1F] dark:text-white font-medium">{totalItems}</strong> pengajuan
          </div>

          <div className="flex items-center gap-2">
            <span>Per halaman:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className="text-[12px] font-medium bg-[#F5F5F7] dark:bg-white/[0.07] rounded-lg px-2 py-1 text-[#1D1D1F] dark:text-white cursor-pointer outline-none"
            >
              <option value={8}>8</option>
              <option value={16}>16</option>
              <option value={24}>24</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {/* Konten Utama: MODE KARTU ATAU MODE TABEL */}
      {paginatedItems.length > 0 ? (
        viewMode === 'card' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {paginatedItems.map((item) => {
              const ticket = item.nomorRegistrasi || item.id;
              const isNewlySubmitted =
                item.isCustomSubmission || item.nomorRegistrasi?.startsWith('TIKET/');
              const isCopy = copiedTicket === ticket;

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-black/[0.12] dark:hover:border-white/[0.16] transition-colors flex flex-col justify-between space-y-4 group relative"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <TableBadge status={item.status} />

                      {isNewlySubmitted && (
                        <span className="px-2 py-0.5 text-[10px] font-medium bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158] rounded-full shrink-0">
                          Baru
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white leading-snug group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors">
                        {item.namaOrmas}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-[#86868B]">
                        {item.singkatan && (
                          <span className="px-1.5 py-0.5 bg-[#F5F5F7] dark:bg-white/[0.08] rounded-md text-[#1D1D1F] dark:text-white font-medium">
                            {item.singkatan}
                          </span>
                        )}
                        <span>&bull;</span>
                        <span>{item.jenisOrmas}</span>
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05] flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <span className="text-[10px] text-[#86868B] block">
                          No. Tiket
                        </span>
                        <span className="font-mono font-medium text-[#1D1D1F] dark:text-white text-[12px] truncate block">
                          {ticket}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyTicket(ticket)}
                        className="p-1.5 text-[#86868B] hover:text-[#0071E3] dark:hover:text-[#0A84FF] rounded-lg hover:bg-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                        title="Salin nomor tiket ini"
                      >
                        {isCopy ? (
                          <span className="text-[10px] font-semibold text-[#1D8A38] dark:text-[#30D158]">Disalin!</span>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        )}
                      </button>
                    </div>

                    {/* Informasi Rincian Pemohon */}
                    <div className="space-y-2.5 pt-1 text-[12px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[11px] text-[#86868B] shrink-0">Ketua / Pemohon</span>
                        <span className="font-medium text-[#1D1D1F] dark:text-white truncate text-right">
                          {item.ketuaUmum || item.pendaftar || '-'}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[11px] text-[#86868B] shrink-0">Lokasi</span>
                        <span className="text-[#6E6E73] dark:text-[#98989D] truncate text-right">
                          {item.distrik ? `Distrik ${item.distrik}` : item.alamat || 'Kabupaten Mimika'}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[11px] text-[#86868B] shrink-0">Tanggal Masuk</span>
                        <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums text-right">
                          {item.tanggalPengajuan || '-'}
                        </span>
                      </div>

                      {/* Progres Kelengkapan */}
                      <div className="pt-1.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#86868B]">Progres Berkas</span>
                          <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                            {item.kelengkapanPersen ?? 0}% ({item.totalDokumen ?? 0}/8 Dok &bull; {item.totalAnggota ?? 0} Angg)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${getProgressColor(item.kelengkapanPersen ?? 0)}`}
                            style={{ width: `${item.kelengkapanPersen ?? 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tombol Aksi Utama */}
                  <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center gap-2">
                    <Link
                      href={`/dashboard/pengajuan/${item.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF] rounded-full transition-colors"
                    >
                      <span>Verifikasi</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPreviewSubmission(item)}
                      title="Pratinjau Ringkas Identitas &amp; Dokumen"
                      className="p-2 text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.07] hover:bg-black/[0.06] dark:hover:bg-white/[0.12] rounded-full transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintTandaTerima(item)}
                      title="Cetak Bukti Tanda Terima (PDF)"
                      className="p-2 text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/10 hover:bg-[#34C759]/15 rounded-full transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ========================================================== */
          /* 2. TAMPILAN MODE TABEL (Rapi, Bersih, Format Spreadsheet) */
          /* ========================================================== */
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="bg-[#FBFBFD] dark:bg-white/[0.02] text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-[0.04em] text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center font-medium">No</th>
                    <th className="py-3 px-4 font-medium">Nama Organisasi &amp; Bidang</th>
                    <th className="py-3 px-4 font-medium">No. Registrasi / Tiket</th>
                    <th className="py-3 px-4 font-medium">Ketua Umum &amp; Kontak</th>
                    <th className="py-3 px-4 font-medium">Lokasi &amp; Distrik</th>
                    <th className="py-3 px-4 font-medium">Progres Berkas</th>
                    <th className="py-3 px-4 font-medium">Status Pengajuan</th>
                    <th className="py-3 px-4 text-center font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedItems.map((item, idx) => {
                    const ticket = item.nomorRegistrasi || item.id;

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors"
                      >
                        <td className="py-3.5 px-4 text-center text-[#86868B] text-[12px] tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-[#1D1D1F] dark:text-white text-[13px]">
                              {item.namaOrmas}
                            </span>
                            {item.singkatan && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                                {item.singkatan}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#86868B] mt-0.5">
                            {item.jenisOrmas}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {ticket}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyTicket(ticket)}
                              className="w-6 h-6 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                              title="Salin nomor tiket"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                          </div>
                          <span className="text-[11px] text-[#86868B] block mt-0.5 tabular-nums">
                            Tgl: {item.tanggalPengajuan || '-'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-[#1D1D1F] dark:text-white">
                            {item.ketuaUmum || item.pendaftar || '-'}
                          </div>
                          {(item.email || item.pendaftarEmail) && (
                            <div className="text-[11px] text-[#86868B] truncate max-w-[180px]">
                              {item.email || item.pendaftarEmail}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <span className="text-[#1D1D1F] dark:text-[#F5F5F7] block truncate">
                            Distrik {item.distrik || 'Mimika Baru'}
                          </span>
                          <span className="text-[11px] text-[#86868B] truncate block">
                            {item.alamat || 'Kabupaten Mimika'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 min-w-[160px]">
                          <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">{item.kelengkapanPersen ?? 0}%</span>
                            <span className="text-[#86868B] tabular-nums">{item.totalDokumen ?? 0}/8 Dok &bull; {item.totalAnggota ?? 0} Angg</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${getProgressColor(item.kelengkapanPersen ?? 0)}`}
                              style={{ width: `${item.kelengkapanPersen ?? 0}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <TableBadge status={item.status} />
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <Link
                            href={`/dashboard/pengajuan/${item.id}`}
                            title={`Tinjau pengajuan ${item.namaOrmas}`}
                            aria-label={`Tinjau pengajuan ${item.namaOrmas}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/20 transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        /* Empty State */
        <div className="p-12 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] text-[#86868B] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Tidak Ada Pengajuan yang Cocok
            </h3>
            <p className="text-[13px] text-[#86868B] max-w-md mx-auto">
              Tidak ditemukan data pengajuan dengan kata kunci &ldquo;{searchTerm}&rdquo; atau filter yang sedang aktif.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white text-[12px] font-medium rounded-full transition-colors cursor-pointer"
          >
            Tampilkan Semua Pengajuan
          </button>
        </div>
      )}

      {/* Kontrol Navigasi Halaman */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            Halaman <strong className="text-[#1D1D1F] dark:text-white font-medium">{currentPage}</strong> dari{' '}
            <strong className="text-[#1D1D1F] dark:text-white font-medium">{totalPages}</strong> ({totalItems} Pengajuan)
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 text-[12px] font-medium rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white hover:bg-black/[0.03] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              &larr; Sebelumnya
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
              if (
                totalPages > 7 &&
                pageNum !== 1 &&
                pageNum !== totalPages &&
                Math.abs(pageNum - currentPage) > 1
              ) {
                if (pageNum === 2 || pageNum === totalPages - 1) {
                  return (
                    <span key={pageNum} className="px-2 text-xs text-[#86868B]">
                      ...
                    </span>
                  );
                }
                return null;
              }

              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                    currentPage === pageNum
                      ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                      : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.06]'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 text-[12px] font-medium rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white hover:bg-black/[0.03] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Cepat Berkas & Identitas Pengajuan */}
      <AppleModal
        isOpen={Boolean(previewSubmission)}
        onClose={() => setPreviewSubmission(null)}
        maxWidth="lg"
        ariaLabel={previewSubmission?.namaOrmas || 'Pratinjau Pengajuan'}
        headerMeta={
          previewSubmission ? (
            <>
              <span className="text-[11px] font-medium bg-[#F5F5F7] text-[#6E6E73] dark:bg-white/[0.08] dark:text-[#98989D] px-2.5 py-0.5 rounded-full">
                Pratinjau
              </span>
              <TableBadge status={previewSubmission.status} />
            </>
          ) : undefined
        }
        title={previewSubmission?.namaOrmas}
        subtitle={
          previewSubmission?.singkatan ? (
            <>
              Singkatan:{' '}
              <span className="font-medium text-[#1D1D1F] dark:text-white">
                {previewSubmission.singkatan}
              </span>
            </>
          ) : undefined
        }
        footer={
          previewSubmission ? (
            <>
              <button
                type="button"
                onClick={() => handlePrintTandaTerima(previewSubmission)}
                className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto inline-flex items-center justify-center gap-1.5`}
              >
                <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                  />
                </svg>
                <span>Cetak Tanda Terima</span>
              </button>
              <Link
                href={`/dashboard/pengajuan/${previewSubmission.id}`}
                className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto inline-flex items-center justify-center gap-1.5`}
              >
                <span>Halaman Verifikasi Lengkap</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </>
          ) : undefined
        }
      >
        {previewSubmission && (
          <>
            {/* Ticket Info Bar */}
            <div className="p-3.5 sm:p-4 bg-[#F5F5F7] dark:bg-white/[0.06] rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-[#86868B] block">
                  Nomor Registrasi / Tiket
                </span>
                <span className="font-mono font-medium text-[13px] text-[#1D1D1F] dark:text-white mt-0.5 block">
                  {previewSubmission.nomorRegistrasi || previewSubmission.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopyTicket(previewSubmission.nomorRegistrasi || previewSubmission.id)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] rounded-full hover:bg-black/[0.03] transition-colors cursor-pointer shrink-0"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                <span>Salin</span>
              </button>
            </div>

            {/* Detail Key-Value List */}
            <dl className={APPLE_MODAL_GROUP}>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Jenis / Bidang</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {previewSubmission.jenisOrmas || 'Sosial Kemasyarakatan'}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Tanggal Pengajuan</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {previewSubmission.tanggalPengajuan || '-'}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Ketua Umum</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {previewSubmission.ketuaUmum || previewSubmission.pendaftar || '-'}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Kontak / Telepon</dt>
                <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {previewSubmission.telepon || '-'}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Email Pemohon</dt>
                <dd className="font-mono text-[#1D1D1F] dark:text-white break-all sm:text-right">
                  {previewSubmission.email || previewSubmission.pendaftarEmail || '-'}
                </dd>
              </div>
                <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                  <dt className="text-[#86868B] shrink-0">Domisili &amp; Sekretariat</dt>
                  <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                    {previewSubmission.alamat
                      ? `${previewSubmission.alamat}, Distrik ${previewSubmission.distrik || 'Mimika Baru'}`
                      : `Distrik ${previewSubmission.distrik || 'Mimika Baru'}`}
                  </dd>
                </div>
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Progres Kelengkapan</dt>
                  <dd className="font-semibold text-[#1D1D1F] dark:text-white tabular-nums sm:text-right">
                    {previewSubmission.kelengkapanPersen ?? 0}% ({previewSubmission.totalDokumen ?? 0}/8 Dok &bull;{' '}
                    {previewSubmission.totalAnggota ?? 0} Angg)
                  </dd>
                </div>
              </dl>

              {/* Gambar & Berkas yang Diunggah Pemohon */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#86868B]">
                    Gambar &amp; Berkas Dikirim Pemohon ({previewSubmission.dokumenList?.length || 0})
                  </h4>
                </div>
                {previewSubmission.dokumenList && previewSubmission.dokumenList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                    {previewSubmission.dokumenList.map((doc) => {
                      const isImg = Boolean(doc.fileUrl && isImageDocument(doc.format, doc.namaFile));
                      const stMeta = getDokumenStatusMeta(doc.statusUnggah);
                      return (
                        <div
                          key={doc.id}
                          className="p-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {isImg && doc.fileUrl ? (
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-10 h-10 rounded-lg overflow-hidden bg-white dark:bg-[#1C1C1E] border border-black/[0.06] shrink-0"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={doc.fileUrl}
                                  alt={doc.namaDokumen}
                                  className="w-full h-full object-cover"
                                />
                              </a>
                            ) : (
                              <span className="w-8 h-8 rounded-lg bg-[#0071E3]/10 text-[#0071E3] text-[10px] font-semibold flex items-center justify-center shrink-0">
                                {doc.format || 'PDF'}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white truncate">
                                {doc.namaDokumen}
                              </p>
                              <p className="text-[10.5px] text-[#86868B] truncate">
                                {stMeta.label} {doc.namaFile ? `· ${doc.namaFile}` : ''}
                              </p>
                            </div>
                          </div>
                          {doc.fileUrl && (
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-[#2C2C2E] text-[#0071E3] dark:text-[#0A84FF] hover:bg-black/[0.04] shrink-0"
                            >
                              Lihat
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#86868B] bg-[#F5F5F7] dark:bg-white/[0.05] rounded-xl px-3.5 py-2.5">
                    Pemohon belum mengunggah berkas atau gambar lampiran.
                  </p>
                )}
              </div>
          </>
        )}
      </AppleModal>
    </div>
  );
}

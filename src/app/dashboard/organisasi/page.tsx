'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import TableBadge from '@/components/dashboard/TableBadge';
import OrganisasiLoading from '@/app/dashboard/organisasi/loading';
import { INITIAL_REGISTERED_ORMAS } from '@/data/dashboard-data';
import { RegisteredOrmas } from '@/types/dashboard';
import { exportToCsv, printReportPdf, printOrmasDetailPdf, exportFullOrmasToExcel } from '@/utils/exportUtils';

export default function OrganisasiPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [ormasData, setOrmasData] = useState<RegisteredOrmas[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [sortField, setSortField] = useState<keyof RegisteredOrmas>('namaOrmas');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Detail Modal State
  const [selectedOrmasForDetail, setSelectedOrmasForDetail] = useState<RegisteredOrmas | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Add Ormas Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSavingNew, setIsSavingNew] = useState(false);
  const [addError, setAddError] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [newOrmasForm, setNewOrmasForm] = useState({
    namaOrmas: '',
    singkatan: '',
    jenisOrmas: 'ORMAS',
    ketuaUmum: '',
    alamat: '',
    distrik: 'Mimika Baru',
    telepon: '',
    email: '',
    nomorSkt: '',
    statusSkt: 'Aktif',
  });

  const loadOrmasList = async () => {
    try {
      const res = await fetch('/api/ormas', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setOrmasData(json.data);
      }
    } catch (err) {
      console.error('Failed to load ormas from API:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrmasList();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('search') || params.get('q');
      if (q) setSearchTerm(q);
    }
  }, []);

  const handleCreateOrmas = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!newOrmasForm.namaOrmas.trim()) {
      setAddError('Nama Organisasi wajib diisi.');
      return;
    }

    setIsSavingNew(true);
    try {
      const res = await fetch('/api/ormas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrmasForm),
      });
      const json = await res.json();
      if (!json.success) {
        setAddError(json.message || 'Gagal menyimpan data Ormas.');
        return;
      }

      await loadOrmasList();
      setShowAddModal(false);
      setNewOrmasForm({
        namaOrmas: '',
        singkatan: '',
        jenisOrmas: 'ORMAS',
        ketuaUmum: '',
        alamat: '',
        distrik: 'Mimika Baru',
        telepon: '',
        email: '',
        nomorSkt: '',
        statusSkt: 'Aktif',
      });
      setToastMsg(`Data "${json.data?.namaOrmas || newOrmasForm.namaOrmas}" berhasil ditambahkan!`);
      setTimeout(() => setToastMsg(null), 3500);
    } catch {
      setAddError('Terjadi kesalahan saat menyimpan data Ormas.');
    } finally {
      setIsSavingNew(false);
    }
  };

  // Keyboard shortcut (Escape) to close detail modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedOrmasForDetail(null);
      }
    };
    if (selectedOrmasForDetail) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [selectedOrmasForDetail]);

  if (isLoading) {
    return <OrganisasiLoading />;
  }

  const handleSort = (field: keyof RegisteredOrmas) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleCopy = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedText(label);
      setTimeout(() => setCopiedText(null), 2500);
    }
  };

  const filtered = ormasData.filter((item) => {
    const matchesCategory = categoryFilter === 'all' || item.jenisOrmas === categoryFilter;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return matchesCategory;

    const matchesSearch =
      (item.namaOrmas && item.namaOrmas.toLowerCase().includes(q)) ||
      (item.singkatan && item.singkatan.toLowerCase().includes(q)) ||
      (item.ketuaUmum && item.ketuaUmum.toLowerCase().includes(q)) ||
      (item.nomorSk && item.nomorSk.toLowerCase().includes(q)) ||
      (item.alamat && item.alamat.toLowerCase().includes(q)) ||
      ((item as any).distrik && (item as any).distrik.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const sorted = [...filtered].sort((a, b) => {
    let valA = (a[sortField] || '') as string;
    let valB = (b[sortField] || '') as string;
    if (typeof valA === 'string') valA = valA.toLowerCase();
    if (typeof valB === 'string') valB = valB.toLowerCase();
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const handleExportExcel = (type: 'all-categories' | 'resmi-only' | 'proses-only' = 'all-categories') => {
    setShowExportMenu(false);
    const timestamp = new Date().toISOString().slice(0, 10);

    if (type === 'resmi-only') {
      const resmiList = ormasData.filter((i: any) => i.status === 'Resmi' || i.statusSk === 'Aktif');
      exportFullOrmasToExcel(resmiList, `Data_Full_Ormas_Resmi_Mimika_${timestamp}`);
    } else if (type === 'proses-only') {
      const prosesList = ormasData.filter((i: any) => i.status !== 'Resmi' && i.statusSk !== 'Aktif');
      exportFullOrmasToExcel(prosesList, `Data_Full_Ormas_Dalam_Proses_Mimika_${timestamp}`);
    } else {
      // 2 Kategori Lengkap (Resmi & Dalam Proses) + Master Sheet
      exportFullOrmasToExcel(ormasData, `Data_Full_Organisasi_Mimika_2_Kategori_${timestamp}`);
    }
  };

  const handleExportCsv = () => {
    setShowExportMenu(false);
    const headers = [
      'Nama Organisasi',
      'Singkatan',
      'Jenis/Bidang',
      'Ketua Umum',
      'Nomor SKT',
      'Masa Berlaku',
      'Status SKT',
      'Alamat Sekretariat',
      'Telepon',
      'Email',
    ];

    const rows = sorted.map((item) => [
      item.namaOrmas,
      item.singkatan || '',
      item.jenisOrmas,
      item.ketuaUmum,
      item.nomorSk,
      item.tanggalBerlaku,
      item.statusSk,
      item.alamat,
      item.telepon,
      item.email,
    ]);

    const timestamp = new Date().toISOString().slice(0, 10);
    exportToCsv(`Data_Direktori_Ormas_Kesbangpol_Mimika_${timestamp}`, headers, rows);
  };

  const handlePrintPdf = () => {
    const headers = ['Nama Organisasi', 'Jenis / Bidang', 'Ketua Umum', 'Nomor SKT', 'Masa Berlaku', 'Status'];
    const rows = sorted.map((item) => [
      item.singkatan ? `${item.namaOrmas} (${item.singkatan})` : item.namaOrmas,
      item.jenisOrmas,
      item.ketuaUmum,
      item.nomorSk,
      item.tanggalBerlaku,
      item.statusSk,
    ]);

    const kategoriLabel = categoryFilter === 'all' ? 'Semua Kategori' : categoryFilter;
    const searchNote = searchTerm ? `Pencarian: "${searchTerm}"` : '';
    const filterDesc = [kategoriLabel, searchNote].filter(Boolean).join(' | ');

    printReportPdf({
      title: 'LAPORAN DIREKTORI ORGANISASI KEMASYARAKATAN (ORMAS)',
      subtitle: 'Data Organisasi Resmi Terdaftar di Badan Kesbangpol Kabupaten Mimika',
      headers,
      rows,
      keteranganFilter: filterDesc,
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Direktori Organisasi
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Master data Ormas terdaftar dan terverifikasi secara sah di Kesbangpol Mimika.
          </p>
        </div>

        {/* Tombol Tambah, Ekspor & Cetak */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF] rounded-full transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Tambah Ormas</span>
          </button>

          {/* Dropdown Ekspor Excel Full Data (2 Kategori) */}
          <div className="relative inline-flex items-center">
            <div className="inline-flex rounded-full overflow-hidden bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]">
              <button
                onClick={() => handleExportExcel('all-categories')}
                title="Ekspor Full Data Organisasi ke Excel (Otomatis 2 Kategori: Resmi & Dalam Proses)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium hover:bg-[#34C759]/15 transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM6 20V4h7v5h5v11H6z" />
                  <path d="M8.5 12h2.2l1.3 2.5 1.3-2.5h2.2l-2.4 4 2.5 4h-2.2l-1.4-2.6-1.4 2.6H8.5l2.5-4-2.5-4z" />
                </svg>
                <span>Ekspor Excel</span>
              </button>
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="px-2.5 py-2 hover:bg-[#34C759]/20 border-l border-[#34C759]/20 transition-colors cursor-pointer"
                title="Pilihan Format Ekspor Excel"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowExportMenu(false)}
                />
                <div className="absolute right-0 top-full mt-2 w-68 bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] border border-black/[0.08] dark:border-white/[0.1] py-2 z-50 text-xs text-[#1D1D1F] dark:text-white">
                  <div className="px-4 py-1.5 text-[10px] font-semibold text-[#86868B] uppercase tracking-wider border-b border-black/[0.05] dark:border-white/[0.06]">
                    Opsi Ekspor Data
                  </div>
                  
                  <button
                    onClick={() => handleExportExcel('all-categories')}
                    className="w-full text-left px-4 py-2.5 hover:bg-[#34C759]/[0.08] flex items-center justify-between text-[#1D8A38] dark:text-[#30D158] font-medium cursor-pointer"
                  >
                    <div>
                      <span>Ekspor Full Data (2 Kategori)</span>
                      <p className="text-[10px] text-[#86868B] font-normal mt-0.5">
                        Sheet Resmi &amp; Sheet Proses terpisah
                      </p>
                    </div>
                    <span className="text-[10px] bg-[#34C759]/12 px-1.5 py-0.5 rounded-full font-mono font-semibold">
                      XLS
                    </span>
                  </button>

                  <button
                    onClick={() => handleExportExcel('resmi-only')}
                    className="w-full text-left px-4 py-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] flex items-center justify-between cursor-pointer"
                  >
                    <span>Kategori Resmi Saja</span>
                    <span className="text-[10px] bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] px-1.5 py-0.5 rounded-full font-mono">
                      XLS
                    </span>
                  </button>

                  <button
                    onClick={() => handleExportExcel('proses-only')}
                    className="w-full text-left px-4 py-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] flex items-center justify-between cursor-pointer"
                  >
                    <span>Kategori Dalam Proses Saja</span>
                    <span className="text-[10px] bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] px-1.5 py-0.5 rounded-full font-mono">
                      XLS
                    </span>
                  </button>

                  <div className="border-t border-black/[0.05] dark:border-white/[0.06] my-1"></div>

                  <button
                    onClick={handleExportCsv}
                    className="w-full text-left px-4 py-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] flex items-center justify-between text-[#6E6E73] dark:text-[#98989D] cursor-pointer"
                  >
                    <span>Format CSV Sederhana</span>
                    <span className="text-[10px] bg-black/[0.05] dark:bg-white/[0.08] px-1.5 py-0.5 rounded-full font-mono">
                      CSV
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            onClick={handlePrintPdf}
            title="Cetak atau simpan sebagai PDF ber-KOP resmi Kesbangpol"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.1] rounded-full transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <label className="text-[12px] font-medium text-[#86868B] shrink-0">Kategori:</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl px-3 py-2 text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 font-medium w-full sm:w-auto cursor-pointer"
          >
            <option value="all">Semua Jenis Ormas</option>
            <option value="Kebudayaan">Kebudayaan & Adat</option>
            <option value="Profesi">Profesi</option>
            <option value="Keagamaan">Keagamaan</option>
            <option value="Kepemudaan">Kepemudaan</option>
          </select>
        </div>

        <div className="w-full sm:w-72 relative">
          <svg className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-2.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Cari nama Ormas, SKT, Ketua..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-8 py-2 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1.5 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white text-sm leading-none cursor-pointer"
              title="Hapus pencarian"
            >
              &times;
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
              <tr>
                <th
                  onClick={() => handleSort('namaOrmas')}
                  className="py-3 px-4 sm:px-6 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Nama Ormas</span>
                    <span className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                      {sortField === 'namaOrmas' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('jenisOrmas')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Jenis</span>
                    <span className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                      {sortField === 'jenisOrmas' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('ketuaUmum')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Ketua Umum</span>
                    <span className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                      {sortField === 'ketuaUmum' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('nomorSk')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>No. SKT / SK</span>
                    <span className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                      {sortField === 'nomorSk' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th className="py-3 px-4 font-medium">Masa Berlaku</th>
                <th
                  onClick={() => handleSort('statusSk')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Status</span>
                    <span className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                      {sortField === 'statusSk' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th className="py-3 px-4 font-medium">Kontak</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {sorted.length > 0 ? (
                sorted.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedOrmasForDetail(item)}
                    className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-[#1D1D1F] dark:text-white group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] text-[13px] transition-colors">
                          {item.namaOrmas}
                        </span>
                        {item.singkatan && (
                          <span className="text-[12px] text-[#86868B] font-normal">
                            ({item.singkatan})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#86868B] mt-0.5 truncate max-w-xs">{item.alamat}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D]">{item.jenisOrmas}</td>
                    <td className="py-3.5 px-4 text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">{item.ketuaUmum}</td>
                    <td className="py-3.5 px-4 font-mono text-[#6E6E73] dark:text-[#98989D] text-[12px]">{item.nomorSk}</td>
                    <td className="py-3.5 px-4 text-[12px] text-[#86868B]">{item.tanggalBerlaku}</td>
                    <td className="py-3.5 px-4">
                      <TableBadge status={item.statusSk} />
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-[#86868B]">
                      <p className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{item.telepon}</p>
                      <p className="truncate max-w-[140px]">{item.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrmasForDetail(item);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/[0.08] dark:hover:bg-[#0A84FF]/[0.15] rounded-full transition-colors cursor-pointer"
                        title="Lihat Detail Profil Organisasi"
                      >
                        <span>Detail</span>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#86868B] font-medium">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <svg className="w-10 h-10 text-[#C7C7CC] dark:text-[#48484A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                      <span className="text-[13px]">
                        {ormasData.length === 0
                          ? 'Belum ada data organisasi kemasyarakatan yang terdaftar di database Kesbangpol.'
                          : 'Tidak ada data organisasi yang sesuai kriteria pencarian.'}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Ormas Detail Modal */}
      {selectedOrmasForDetail && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedOrmasForDetail(null)}
        >
          <div
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-2xl w-full shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] relative my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card text-[#1D1D1F] dark:text-[#F5F5F7]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.06] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <TableBadge status={selectedOrmasForDetail.statusSk} />
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-2.5 py-0.5 rounded-full">
                    {selectedOrmasForDetail.jenisOrmas}
                  </span>
                  <span className="text-[11px] font-mono text-[#86868B]">
                    {selectedOrmasForDetail.id}
                  </span>
                </div>
                <h2 className="text-[17px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                  {selectedOrmasForDetail.namaOrmas}
                  {selectedOrmasForDetail.singkatan && (
                    <span className="ml-1.5 text-[14px] font-normal text-[#86868B]">
                      ({selectedOrmasForDetail.singkatan})
                    </span>
                  )}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrmasForDetail(null)}
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Tutup modal"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* SKT Highlight Row */}
              <div className="bg-[#F5F5F7] dark:bg-white/[0.06] p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-[11px] font-medium text-[#86868B] block">
                    Nomor SKT / SK Kesbangpol
                  </span>
                  <span className="font-mono font-medium text-[13px] text-[#1D1D1F] dark:text-white mt-0.5 block select-all break-all">
                    {selectedOrmasForDetail.nomorSk}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(selectedOrmasForDetail.nomorSk, 'skt')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors shrink-0 cursor-pointer ${
                    copiedText === 'skt'
                      ? 'bg-[#34C759] text-white'
                      : 'bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1]'
                  }`}
                >
                  {copiedText === 'skt' ? 'Tersalin!' : 'Salin SK'}
                </button>
              </div>

              {/* Clean Key-Value Specification Rows */}
              <dl className="divide-y divide-black/[0.05] dark:divide-white/[0.06] border-t border-b border-black/[0.05] dark:border-white/[0.06] text-[12px]">
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Ketua Umum</dt>
                  <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                    {selectedOrmasForDetail.ketuaUmum}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Masa Berlaku SKT</dt>
                  <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                    {selectedOrmasForDetail.tanggalBerlaku}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                  <dt className="text-[#86868B] shrink-0">Alamat Sekretariat</dt>
                  <dd className="text-[#1D1D1F] dark:text-white leading-relaxed sm:text-right">
                    {selectedOrmasForDetail.alamat}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Telepon / WhatsApp</dt>
                  <dd className="font-mono sm:text-right">
                    <a href={`tel:${selectedOrmasForDetail.telepon}`} className="text-[#0071E3] dark:text-[#0A84FF] hover:underline">
                      {selectedOrmasForDetail.telepon}
                    </a>
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Email Resmi</dt>
                  <dd className="font-mono break-all sm:text-right">
                    <a href={`mailto:${selectedOrmasForDetail.email}`} className="text-[#0071E3] dark:text-[#0A84FF] hover:underline">
                      {selectedOrmasForDetail.email}
                    </a>
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/10 rounded-xl px-3.5 py-2.5">
                Terverifikasi aktif oleh Badan Kesbangpol Kabupaten Mimika.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="px-5 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  selectedOrmasForDetail &&
                  printOrmasDetailPdf({
                    namaOrmas: selectedOrmasForDetail.namaOrmas,
                    singkatan: selectedOrmasForDetail.singkatan,
                    jenisOrmas: selectedOrmasForDetail.jenisOrmas,
                    nomorSk: selectedOrmasForDetail.nomorSk,
                    masaBerlaku: selectedOrmasForDetail.tanggalBerlaku,
                    ketuaUmum: selectedOrmasForDetail.ketuaUmum,
                    alamat: selectedOrmasForDetail.alamat,
                    telepon: selectedOrmasForDetail.telepon,
                    email: selectedOrmasForDetail.email,
                    statusSkt: selectedOrmasForDetail.statusSk,
                  })
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                <span>Cetak Profil (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrmasForDetail(null)}
                className="w-full sm:w-auto px-5 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] transition-colors text-center cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[100] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Modal Tambah Data Ormas Baru */}
      {showAddModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 overflow-y-auto modal-backdrop"
          onClick={() => setShowAddModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1C1E] w-full max-w-xl rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-[0_20px_50px_rgba(0,0,0,0.2)] overflow-hidden my-auto max-h-[90vh] flex flex-col modal-card"
          >
            <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Input Data Organisasi
                </h2>
                <p className="text-[12px] text-[#86868B]">
                  Tambahkan data Ormas langsung ke direktori Kesbangpol Mimika.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreateOrmas} className="p-5 space-y-3.5 overflow-y-auto text-xs">
              {addError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold">
                  {addError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Nama Organisasi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newOrmasForm.namaOrmas}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, namaOrmas: e.target.value })}
                    placeholder="Contoh: Pemuda Peduli Lingkungan Mimika"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Singkatan
                  </label>
                  <input
                    type="text"
                    value={newOrmasForm.singkatan}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, singkatan: e.target.value })}
                    placeholder="PPLM"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Jenis / Bidang Ormas
                  </label>
                  <select
                    value={newOrmasForm.jenisOrmas}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, jenisOrmas: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ORMAS">ORMAS</option>
                    <option value="Kepemudaan">Kepemudaan</option>
                    <option value="Keagamaan">Keagamaan</option>
                    <option value="Kebudayaan">Kebudayaan &amp; Adat</option>
                    <option value="Profesi">Profesi</option>
                    <option value="Sosial Kemasyarakatan">Sosial Kemasyarakatan</option>
                    <option value="Lingkungan Hidup">Lingkungan Hidup</option>
                    <option value="FKUB">FKUB</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Nama Ketua Umum
                  </label>
                  <input
                    type="text"
                    value={newOrmasForm.ketuaUmum}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, ketuaUmum: e.target.value })}
                    placeholder="Nama pimpinan organisasi"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Distrik
                  </label>
                  <input
                    type="text"
                    value={newOrmasForm.distrik}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, distrik: e.target.value })}
                    placeholder="Mimika Baru"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Status SKT
                  </label>
                  <select
                    value={newOrmasForm.statusSkt}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, statusSkt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Aktif">Aktif (Resmi)</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Proses Perpanjangan">Proses Perpanjangan</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Alamat Sekretariat
                </label>
                <input
                  type="text"
                  value={newOrmasForm.alamat}
                  onChange={(e) => setNewOrmasForm({ ...newOrmasForm, alamat: e.target.value })}
                  placeholder="Jl. Cenderawasih No. 10, Timika"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    No. Telepon
                  </label>
                  <input
                    type="text"
                    value={newOrmasForm.telepon}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, telepon: e.target.value })}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Email Resmi
                  </label>
                  <input
                    type="email"
                    value={newOrmasForm.email}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, email: e.target.value })}
                    placeholder="email@ormas.or.id"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Nomor SKT (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newOrmasForm.nomorSkt}
                    onChange={(e) => setNewOrmasForm({ ...newOrmasForm, nomorSkt: e.target.value })}
                    placeholder="Otomatis jika aktif"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingNew}
                  className="px-5 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] disabled:opacity-50 cursor-pointer"
                >
                  {isSavingNew ? 'Menyimpan...' : 'Simpan Data Ormas'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

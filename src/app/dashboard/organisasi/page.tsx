'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import QrCodeSvg from '@/components/dashboard/QrCodeSvg';
import {
  AppleModal,
  AppleConfirmModal,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_SELECT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_GROUP,
} from '@/components/dashboard/AppleModal';
import OrganisasiLoading from '@/app/dashboard/organisasi/loading';
import { RegisteredOrmas } from '@/types/dashboard';
import { exportToCsv, printReportPdf, printOrmasDetailPdf, exportFullOrmasToExcel } from '@/utils/exportUtils';
import {
  evaluatePemutakhiranStatus,
  isImageDocument,
  MIMIKA_DISTRICTS,
  PemutakhiranAlert,
} from '@/lib/menosidak';
import {
  DEFAULT_JENIS_ORMAS_OPTIONS,
  fetchActiveJenisOrmasOptions,
  withCurrentOption,
} from '@/lib/masterOptions';
import { createNotification } from '@/services/notificationService';
import { buildOrmasQrUrl } from '@/lib/qrHelper';

type PemutakhiranFilterKind =
  | 'needs_action'
  | 'skt_kadaluarsa'
  | 'skt_segera_habis'
  | 'dokumen_kurang'
  | 'data_usang';

export default function OrganisasiPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [ormasData, setOrmasData] = useState<RegisteredOrmas[]>([]);
  const [viewMode, setViewMode] = useState<'all' | 'pemutakhiran'>('all');
  const [pemutakhiranFilter, setPemutakhiranFilter] =
    useState<PemutakhiranFilterKind>('needs_action');
  const [reminderDays, setReminderDays] = useState(60);
  const [staleDays, setStaleDays] = useState(180);
  const [jenisOptions, setJenisOptions] = useState<string[]>([...DEFAULT_JENIS_ORMAS_OPTIONS]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [editingOrmas, setEditingOrmas] = useState<RegisteredOrmas | null>(null);
  const [editForm, setEditForm] = useState({
    alamat: '',
    telepon: '',
    email: '',
    masaBerlakuSkt: '',
    statusSkt: 'Aktif',
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [sortField, setSortField] = useState<keyof RegisteredOrmas>('namaOrmas');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Detail Modal State
  const [selectedOrmasForDetail, setSelectedOrmasForDetail] = useState<RegisteredOrmas | null>(null);
  const [detailDocsState, setDetailDocsState] = useState<{
    ormasId: string;
    docs: Array<{
      id: string;
      namaDokumen: string;
      namaFile: string | null;
      fileUrl: string | null;
      format: string;
      deskripsi: string | null;
      statusUnggah: string;
    }>;
  }>({ ormasId: '', docs: [] });
  const detailDocs = selectedOrmasForDetail && detailDocsState.ormasId === selectedOrmasForDetail.id
    ? detailDocsState.docs
    : [];
  const isLoadingDetailDocs = Boolean(
    selectedOrmasForDetail && detailDocsState.ormasId !== selectedOrmasForDetail.id
  );
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Delete Ormas Confirm State
  const [selectedOrmasForDelete, setSelectedOrmasForDelete] = useState<RegisteredOrmas | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const handleConfirmDeleteOrmas = async () => {
    if (!selectedOrmasForDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/ormas/${encodeURIComponent(selectedOrmasForDelete.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setOrmasData((prev) => prev.filter((item) => item.id !== selectedOrmasForDelete.id));
        if (selectedOrmasForDetail?.id === selectedOrmasForDelete.id) {
          setSelectedOrmasForDetail(null);
        }
        setToastMsg(json.message || `Organisasi "${selectedOrmasForDelete.namaOrmas}" berhasil dihapus.`);
        setTimeout(() => setToastMsg(null), 3500);
        setSelectedOrmasForDelete(null);
      } else {
        setToastMsg(json.message || 'Gagal menghapus data organisasi.');
        setTimeout(() => setToastMsg(null), 3500);
      }
    } catch {
      setToastMsg('Gagal menghubungkan ke server saat menghapus organisasi.');
      setTimeout(() => setToastMsg(null), 3500);
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/ormas', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/pengaturan', { cache: 'no-store' }).then((r) => r.json()),
      fetchActiveJenisOrmasOptions(),
    ])
      .then(([ormasJson, settingsJson, masterJenis]) => {
        if (!active) return;
        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          setOrmasData(ormasJson.data);
        }
        if (settingsJson.success && settingsJson.data) {
          setReminderDays(Number(settingsJson.data.batasPengingatHari || 60));
          setStaleDays(Number(settingsJson.data.batasPemutakhiranHari || 180));
        }
        setJenisOptions(masterJenis);
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const q = params.get('search') || params.get('q');
          if (q) setSearchTerm(q);
          if (params.get('view') === 'pemutakhiran') {
            setViewMode('pemutakhiran');
          }
        }
      })
      .catch((err) => console.error('Failed to load ormas from API:', err))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const targetId = selectedOrmasForDetail?.id;
    if (!targetId) return;
    let active = true;
    fetch(`/api/dokumen?ormasId=${encodeURIComponent(targetId)}`, {
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const uploaded =
          json.success && Array.isArray(json.data)
            ? (json.data as Array<{
                id: string;
                namaDokumen: string;
                namaFile: string | null;
                fileUrl: string | null;
                format: string;
                deskripsi: string | null;
                statusUnggah: string;
              }>).filter((d) => d.statusUnggah && d.statusUnggah !== 'belum_unggah')
            : [];
        setDetailDocsState({ ormasId: targetId, docs: uploaded });
      })
      .catch(() => {
        if (active) setDetailDocsState({ ormasId: targetId, docs: [] });
      });
    return () => {
      active = false;
    };
  }, [selectedOrmasForDetail]);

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

  const evaluatedMap = useMemo(() => {
    const map = new Map<
      string,
      { alerts: PemutakhiranAlert[]; needsAction: boolean }
    >();
    for (const ormas of ormasData) {
      const evaluation = evaluatePemutakhiranStatus({
        statusSkt: ormas.statusSkt || ormas.statusSk,
        masaBerlakuSkt: ormas.masaBerlakuSkt || ormas.tanggalBerlaku,
        alamatSekretariat: ormas.alamatSekretariatMurni || ormas.alamat,
        kelengkapanPersen: ormas.kelengkapanPersen ?? 0,
        updatedAt: ormas.updatedAt,
        batasPengingatHari: reminderDays,
        batasPemutakhiranHari: staleDays,
      });
      map.set(ormas.id, {
        alerts: evaluation.alerts,
        needsAction: evaluation.needsAction,
      });
    }
    return map;
  }, [ormasData, reminderDays, staleDays]);

  const pemutakhiranCounts = useMemo(() => {
    let needsAction = 0;
    let expired = 0;
    let expiringSoon = 0;
    let incomplete = 0;
    let stale = 0;
    for (const val of evaluatedMap.values()) {
      if (val.needsAction) needsAction++;
      if (val.alerts.some((a) => a.kode === 'skt_kadaluarsa')) expired++;
      if (val.alerts.some((a) => a.kode === 'skt_segera_habis')) expiringSoon++;
      if (val.alerts.some((a) => a.kode === 'dokumen_kurang')) incomplete++;
      if (val.alerts.some((a) => a.kode === 'data_usang')) stale++;
    }
    return { needsAction, expired, expiringSoon, incomplete, stale };
  }, [evaluatedMap]);

  if (isLoading) {
    return <OrganisasiLoading />;
  }

  const showTempToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleSendReminder = async (ormas: RegisteredOrmas) => {
    setSendingId(ormas.id);
    try {
      const evalInfo = evaluatedMap.get(ormas.id);
      const alerts = evalInfo?.alerts || [];
      const summaryAlert =
        alerts.map((a) => a.label).join('; ') || 'Pemutakhiran berkala data Ormas';
      await createNotification({
        title: `Pengingat Pemutakhiran: ${ormas.namaOrmas}`,
        message: `Mohon segera memutakhirkan data organisasi (${summaryAlert}).`,
        type: alerts.some((a) => a.severity === 'critical') ? 'warning' : 'info',
        category: 'sistem',
        sender: 'Sistem MENOSIDAK KANDA',
        recipientRole: 'ormas',
        targetOrmas: ormas.namaOrmas,
        targetEmail: ormas.email !== '-' ? ormas.email : undefined,
        link: '/dashboard-ormas/organisasi',
      });
      showTempToast(`Notifikasi pengingat terkirim untuk "${ormas.namaOrmas}".`);
    } catch {
      showTempToast('Gagal mengirim notifikasi pengingat.');
    } finally {
      setSendingId(null);
    }
  };

  const openQuickEdit = (ormas: RegisteredOrmas) => {
    setEditingOrmas(ormas);
    setEditForm({
      alamat: ormas.alamatSekretariatMurni || ormas.alamat || '',
      telepon: ormas.telepon === '-' ? '' : ormas.telepon,
      email: ormas.email === '-' ? '' : ormas.email,
      masaBerlakuSkt:
        ormas.masaBerlakuSkt && ormas.masaBerlakuSkt !== '-' ? ormas.masaBerlakuSkt : '',
      statusSkt: ormas.statusSkt || ormas.statusSk || 'Aktif',
    });
  };

  const handleSaveQuickUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrmas) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch('/api/ormas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingOrmas.id,
          alamatSekretariat: editForm.alamat,
          telepon: editForm.telepon,
          email: editForm.email,
          masaBerlakuSkt: editForm.masaBerlakuSkt,
          statusSkt: editForm.statusSkt,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showTempToast(`Data pemutakhiran "${editingOrmas.namaOrmas}" disimpan.`);
        setEditingOrmas(null);
        await loadOrmasList();
      } else {
        showTempToast(json.message || 'Gagal memperbarui data Ormas.');
      }
    } catch {
      showTempToast('Terjadi kesalahan saat menyimpan pemutakhiran.');
    } finally {
      setIsSavingEdit(false);
    }
  };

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
    if (viewMode === 'pemutakhiran') {
      const evalInfo = evaluatedMap.get(item.id);
      if (pemutakhiranFilter === 'needs_action' && !evalInfo?.needsAction) return false;
      if (
        pemutakhiranFilter !== 'needs_action' &&
        !evalInfo?.alerts.some((a) => a.kode === pemutakhiranFilter)
      ) {
        return false;
      }
    }

    const matchesCategory = categoryFilter === 'all' || item.jenisOrmas === categoryFilter;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return matchesCategory;

    const matchesSearch =
      (item.namaOrmas && item.namaOrmas.toLowerCase().includes(q)) ||
      (item.singkatan && item.singkatan.toLowerCase().includes(q)) ||
      (item.ketuaUmum && item.ketuaUmum.toLowerCase().includes(q)) ||
      (item.nomorSk && item.nomorSk.toLowerCase().includes(q)) ||
      (item.alamat && item.alamat.toLowerCase().includes(q)) ||
      (item.distrik && item.distrik.toLowerCase().includes(q));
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
      const resmiList = ormasData.filter((i) => i.status === 'Resmi' || i.statusSk === 'Aktif');
      exportFullOrmasToExcel(resmiList, `Data_Full_Ormas_Resmi_Mimika_${timestamp}`);
    } else if (type === 'proses-only') {
      const prosesList = ormasData.filter((i) => i.status !== 'Resmi' && i.statusSk !== 'Aktif');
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
      'Nomor Terdaftar',
      'Masa Berlaku',
      'Status Terdaftar',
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
    const headers = ['Nama Organisasi', 'Jenis / Bidang', 'Ketua Umum', 'Nomor Terdaftar', 'Masa Berlaku', 'Status'];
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
            Direktori &amp; Pemutakhiran Organisasi
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Master data Ormas terdaftar serta pemantauan kelengkapan dan masa berlaku (ambang pengingat {reminderDays} hari).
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

      {/* Segmented View Switch + Pemutakhiran Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              Semua Organisasi ({ormasData.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pemutakhiran')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                viewMode === 'pemutakhiran'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <span>Perlu Pemutakhiran</span>
              {pemutakhiranCounts.needsAction > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#FF9F0A]/20 text-[#B26A00] dark:text-[#FFB340] tabular-nums">
                  {pemutakhiranCounts.needsAction}
                </span>
              )}
            </button>
          </div>

          {viewMode === 'pemutakhiran' && (
            <Link
              href="/dashboard/pengaturan"
              className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
            >
              Atur ambang pengingat ({reminderDays} hari) &rarr;
            </Link>
          )}
        </div>

        {viewMode === 'pemutakhiran' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'needs_action', label: `Perlu Tindakan (${pemutakhiranCounts.needsAction})` },
                { id: 'skt_kadaluarsa', label: `Kedaluwarsa (${pemutakhiranCounts.expired})` },
                { id: 'skt_segera_habis', label: `Segera Habis (${pemutakhiranCounts.expiringSoon})` },
                { id: 'dokumen_kurang', label: `Berkas Kurang (${pemutakhiranCounts.incomplete})` },
                { id: 'data_usang', label: `Data Usang (${pemutakhiranCounts.stale})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPemutakhiranFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                  pemutakhiranFilter === tab.id
                    ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                    : 'bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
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
            {jenisOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-72 relative">
          <svg className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-2.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Cari nama Ormas, nomor terdaftar, Ketua..."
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
                    <span>No. Terdaftar</span>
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
                <th className="py-3 px-4 font-medium">Kelengkapan</th>
                <th className="py-3 px-4 font-medium">Kontak</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {sorted.length > 0 ? (
                sorted.map((item) => {
                  const skor = item.kelengkapanPersen ?? 0;
                  const evalAlerts = evaluatedMap.get(item.id)?.alerts || [];
                  return (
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
                      {viewMode === 'pemutakhiran' && evalAlerts.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {evalAlerts.map((a) => (
                            <span
                              key={a.kode}
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                a.severity === 'critical'
                                  ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
                                  : a.severity === 'warning'
                                  ? 'bg-[#FF9F0A]/15 text-[#B26A00] dark:text-[#FFB340]'
                                  : 'bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF]'
                              }`}
                            >
                              {a.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D]">{item.jenisOrmas}</td>
                    <td className="py-3.5 px-4 text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">{item.ketuaUmum}</td>
                    <td className="py-3.5 px-4 font-mono text-[#6E6E73] dark:text-[#98989D] text-[12px]">{item.nomorSk}</td>
                    <td className="py-3.5 px-4 text-[12px] text-[#86868B]">{item.tanggalBerlaku}</td>
                    <td className="py-3.5 px-4">
                      <TableBadge status={item.statusSk} />
                    </td>
                    <td className="py-3.5 px-4 min-w-[110px]">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-mono font-medium text-[#1D1D1F] dark:text-white">{skor}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            skor >= 80 ? 'bg-[#34C759]' : skor >= 50 ? 'bg-[#FF9F0A]' : 'bg-[#FF3B30]'
                          }`}
                          style={{ width: `${skor}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-[#86868B]">
                      <p className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{item.telepon}</p>
                      <p className="truncate max-w-[140px]">{item.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        {viewMode === 'pemutakhiran' && (
                          <button
                            type="button"
                            disabled={sendingId === item.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSendReminder(item);
                            }}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#B26A00] dark:text-[#FFB340] hover:bg-[#FF9F0A]/15 disabled:opacity-50 transition-colors cursor-pointer"
                            title={sendingId === item.id ? 'Mengirim pengingat...' : `Kirim pengingat ke ${item.namaOrmas}`}
                            aria-label={`Kirim pengingat ke ${item.namaOrmas}`}
                          >
                            {sendingId === item.id ? (
                              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                                <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                              </svg>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openQuickEdit(item);
                          }}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] dark:hover:text-white dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                          title="Mutakhirkan cepat data Ormas"
                          aria-label={`Mutakhirkan ${item.namaOrmas}`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrmasForDetail(item);
                          }}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                          title="Lihat Detail Profil Organisasi"
                          aria-label={`Detail ${item.namaOrmas}`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrmasForDelete(item);
                          }}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 dark:hover:text-[#FF453A] dark:hover:bg-[#FF453A]/15 transition-colors cursor-pointer"
                          title={`Hapus ${item.namaOrmas}`}
                          aria-label={`Hapus ${item.namaOrmas}`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#86868B] font-medium">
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
      <AppleModal
        isOpen={Boolean(selectedOrmasForDetail)}
        onClose={() => setSelectedOrmasForDetail(null)}
        maxWidth="2xl"
        ariaLabel="Detail Organisasi"
        headerMeta={
          selectedOrmasForDetail ? (
            <>
              <TableBadge status={selectedOrmasForDetail.statusSk} />
              <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-2.5 py-0.5 rounded-full">
                {selectedOrmasForDetail.jenisOrmas}
              </span>
              <span className="text-[11px] font-mono text-[#86868B]">
                {selectedOrmasForDetail.id}
              </span>
            </>
          ) : undefined
        }
        title={
          selectedOrmasForDetail ? (
            <>
              {selectedOrmasForDetail.namaOrmas}
              {selectedOrmasForDetail.singkatan && (
                <span className="ml-1.5 text-[14px] font-normal text-[#86868B]">
                  ({selectedOrmasForDetail.singkatan})
                </span>
              )}
            </>
          ) : undefined
        }
        footer={
          selectedOrmasForDetail ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = selectedOrmasForDetail;
                  setSelectedOrmasForDetail(null);
                  openQuickEdit(target);
                }}
                className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
              >
                Mutakhirkan Data
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrmasForDelete(selectedOrmasForDetail)}
                className="px-4 py-2 rounded-full text-[13px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/[0.08] hover:bg-[#FF3B30]/[0.15] transition-colors w-full sm:w-auto cursor-pointer"
              >
                Hapus Organisasi
              </button>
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
                <span>Cetak Profil (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrmasForDetail(null)}
                className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
              >
                Tutup
              </button>
            </>
          ) : undefined
        }
      >
        {selectedOrmasForDetail && (
          <>
            {/* SKT Highlight Row */}
            <div className="bg-[#F5F5F7] dark:bg-white/[0.06] p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <span className="text-[11px] font-medium text-[#86868B] block">
                  Nomor Terdaftar Resmi Kesbangpol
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
                {copiedText === 'skt' ? 'Tersalin!' : 'Salin Nomor'}
              </button>
            </div>

            {/* Apple Grouped Specification Rows */}
            <dl className={APPLE_MODAL_GROUP}>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Ketua Umum</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {selectedOrmasForDetail.ketuaUmum}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Masa Berlaku</dt>
                <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {selectedOrmasForDetail.tanggalBerlaku}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                <dt className="text-[#86868B] shrink-0">Alamat Sekretariat</dt>
                <dd className="text-[#1D1D1F] dark:text-white leading-relaxed sm:text-right">
                  {selectedOrmasForDetail.alamat}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Telepon / WhatsApp</dt>
                <dd className="font-mono sm:text-right">
                  <a
                    href={`tel:${selectedOrmasForDetail.telepon}`}
                    className="text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                  >
                    {selectedOrmasForDetail.telepon}
                  </a>
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Email Resmi</dt>
                <dd className="font-mono break-all sm:text-right">
                  <a
                    href={`mailto:${selectedOrmasForDetail.email}`}
                    className="text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                  >
                    {selectedOrmasForDetail.email}
                  </a>
                </dd>
              </div>
            </dl>

            {/* QR Code Profil Digital & Skor Kelengkapan Data (Inovasi Utama PKA) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
              <div className="sm:col-span-4 bg-[#F5F5F7] dark:bg-white/[0.06] rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2">
                <QrCodeSvg value={buildOrmasQrUrl(selectedOrmasForDetail.id)} size={104} />
                <Link
                  href={`/verifikasi/${selectedOrmasForDetail.id}`}
                  target="_blank"
                  className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                >
                  Halaman Verifikasi QR ↗
                </Link>
              </div>

              <div className="sm:col-span-8 bg-[#F5F5F7] dark:bg-white/[0.06] rounded-2xl p-4 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="font-medium text-[#6E6E73] dark:text-[#98989D]">
                      Skor Kelengkapan Data
                    </span>
                    <span className="font-mono font-semibold text-[#1D1D1F] dark:text-white">
                      {selectedOrmasForDetail.kelengkapanPersen ?? 0}% ({selectedOrmasForDetail.kelengkapanKategori || 'Perlu Dilengkapi'})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-black/[0.07] dark:bg-white/[0.1] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        (selectedOrmasForDetail.kelengkapanPersen ?? 0) >= 80
                          ? 'bg-[#34C759]'
                          : (selectedOrmasForDetail.kelengkapanPersen ?? 0) >= 50
                          ? 'bg-[#FF9F0A]'
                          : 'bg-[#FF3B30]'
                      }`}
                      style={{ width: `${selectedOrmasForDetail.kelengkapanPersen ?? 0}%` }}
                    />
                  </div>
                </div>

                {selectedOrmasForDetail.missingItems && selectedOrmasForDetail.missingItems.length > 0 ? (
                  <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                    <span className="font-medium text-[#1D1D1F] dark:text-white">Perlu dilengkapi: </span>
                    {selectedOrmasForDetail.missingItems.slice(0, 3).join(', ')}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#1D8A38] dark:text-[#30D158] font-medium">
                    Data identitas, legalitas, dan berkas lengkap.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/cetak?template=kartu&ormasId=${selectedOrmasForDetail.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors"
                  >
                    Cetak Kartu Identitas
                  </Link>
                  <Link
                    href={`/dashboard/cetak?template=profil&ormasId=${selectedOrmasForDetail.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors"
                  >
                    Pusat Cetak 8 Dokumen
                  </Link>
                </div>
              </div>
            </div>

            {/* Media & Berkas Metadata Tersimpan */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#86868B]">
                  Media &amp; Berkas Tersimpan ({detailDocs.length})
                </h3>
                {isLoadingDetailDocs && (
                  <span className="text-[11px] text-[#86868B]">Memuat berkas...</span>
                )}
              </div>

              {detailDocs.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {detailDocs.map((doc) => {
                    const isImg = Boolean(doc.fileUrl && isImageDocument(doc.format, doc.namaFile));
                    return (
                      <div
                        key={doc.id}
                        className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isImg && doc.fileUrl ? (
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-10 h-10 rounded-lg overflow-hidden bg-white dark:bg-white/[0.08] shrink-0 border border-black/[0.06]"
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
                            <p className="text-[12px] font-semibold text-[#1D1D1F] dark:text-white truncate">
                              {doc.namaDokumen}
                            </p>
                            <p className="text-[11px] text-[#86868B] truncate">
                              {doc.deskripsi || doc.namaFile || 'Tersimpan di database'}
                            </p>
                          </div>
                        </div>
                        {doc.fileUrl && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-[#2C2C2E] text-[#0071E3] dark:text-[#0A84FF] hover:bg-black/[0.04] transition-colors"
                            >
                              Lihat
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                !isLoadingDetailDocs && (
                  <p className="text-[12px] text-[#86868B] bg-[#F5F5F7] dark:bg-white/[0.05] rounded-xl px-3.5 py-2.5">
                    Belum ada berkas atau media metadata yang diunggah pemohon.
                  </p>
                )
              )}
            </div>

            <p className="text-[11.5px] text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/10 rounded-xl px-3.5 py-2.5 font-medium">
              Tercatat dalam basis data MENOSIDAK KANDA Badan Kesbangpol Kabupaten Mimika.
            </p>
          </>
        )}
      </AppleModal>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] dark:bg-[#2C2C2E] text-white text-xs font-medium shadow-[0_12px_32px_rgba(0,0,0,0.22)] border border-black/[0.08] dark:border-white/[0.1] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Modal Tambah Data Ormas Baru */}
      <AppleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Input Data Organisasi"
        subtitle="Tambahkan data Ormas langsung ke direktori Kesbangpol Mimika."
        maxWidth="xl"
        asForm
        onSubmit={handleCreateOrmas}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSavingNew}
              className={APPLE_MODAL_BTN_PRIMARY}
            >
              {isSavingNew ? 'Menyimpan...' : 'Simpan Data Ormas'}
            </button>
          </>
        }
      >
        {addError && <div className={APPLE_MODAL_ERROR}>{addError}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <label className={APPLE_MODAL_LABEL}>
              Nama Organisasi <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              value={newOrmasForm.namaOrmas}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, namaOrmas: e.target.value })}
              placeholder="Contoh: Pemuda Peduli Lingkungan Mimika"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Singkatan</label>
            <input
              type="text"
              value={newOrmasForm.singkatan}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, singkatan: e.target.value })}
              placeholder="PPLM"
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Jenis / Bidang Ormas</label>
            <select
              value={newOrmasForm.jenisOrmas}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, jenisOrmas: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              {withCurrentOption(jenisOptions, newOrmasForm.jenisOrmas).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Nama Ketua Umum</label>
            <input
              type="text"
              value={newOrmasForm.ketuaUmum}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, ketuaUmum: e.target.value })}
              placeholder="Nama pimpinan organisasi"
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Distrik</label>
            <select
              value={newOrmasForm.distrik}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, distrik: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              {MIMIKA_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  Distrik {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Status Terdaftar</label>
            <select
              value={newOrmasForm.statusSkt}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, statusSkt: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="Aktif">Aktif (Resmi)</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Proses Perpanjangan">Proses Perpanjangan</option>
            </select>
          </div>
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>Alamat Sekretariat</label>
          <input
            type="text"
            value={newOrmasForm.alamat}
            onChange={(e) => setNewOrmasForm({ ...newOrmasForm, alamat: e.target.value })}
            placeholder="Jl. Cenderawasih No. 10, Timika"
            className={APPLE_MODAL_INPUT}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>No. Telepon</label>
            <input
              type="text"
              value={newOrmasForm.telepon}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, telepon: e.target.value })}
              placeholder="0812-xxxx-xxxx"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Email Resmi</label>
            <input
              type="email"
              value={newOrmasForm.email}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, email: e.target.value })}
              placeholder="email@ormas.or.id"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Nomor Terdaftar (Opsional)</label>
            <input
              type="text"
              value={newOrmasForm.nomorSkt}
              onChange={(e) => setNewOrmasForm({ ...newOrmasForm, nomorSkt: e.target.value })}
              placeholder="Otomatis jika aktif"
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
      </AppleModal>

      {/* Konfirmasi Hapus Organisasi */}
      <AppleConfirmModal
        isOpen={Boolean(selectedOrmasForDelete)}
        onClose={() => {
          if (!isDeleting) setSelectedOrmasForDelete(null);
        }}
        onConfirm={handleConfirmDeleteOrmas}
        tone="danger"
        loading={isDeleting}
        loadingLabel="Menghapus..."
        title="Hapus Data Organisasi?"
        description={
          selectedOrmasForDelete
            ? isDeleting
              ? `Sedang menghapus "${selectedOrmasForDelete.namaOrmas}" beserta seluruh data terkait dari database...`
              : `Organisasi "${selectedOrmasForDelete.namaOrmas}" beserta seluruh data pengurus, dokumen persyaratan, pengajuan, monitoring, pembinaan, dan laporan kegiatan terkait akan dihapus permanen dari database.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        cancelLabel="Batal"
      />

      {/* Modal Pemutakhiran Cepat Data Ormas */}
      <AppleModal
        isOpen={Boolean(editingOrmas)}
        onClose={() => setEditingOrmas(null)}
        title="Pemutakhiran Cepat Data Ormas"
        subtitle={editingOrmas?.namaOrmas}
        maxWidth="md"
        asForm
        onSubmit={handleSaveQuickUpdate}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingOrmas(null)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button type="submit" disabled={isSavingEdit} className={APPLE_MODAL_BTN_PRIMARY}>
              {isSavingEdit ? 'Menyimpan...' : 'Simpan Pemutakhiran'}
            </button>
          </>
        }
      >
        <div>
          <label className={APPLE_MODAL_LABEL}>Alamat Sekretariat</label>
          <input
            type="text"
            value={editForm.alamat}
            onChange={(e) => setEditForm({ ...editForm, alamat: e.target.value })}
            className={APPLE_MODAL_INPUT}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Telepon / WhatsApp</label>
            <input
              type="text"
              value={editForm.telepon}
              onChange={(e) => setEditForm({ ...editForm, telepon: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Email Resmi</label>
            <input
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Masa Berlaku</label>
            <input
              type="text"
              placeholder="Contoh: 31 Desember 2028"
              value={editForm.masaBerlakuSkt}
              onChange={(e) => setEditForm({ ...editForm, masaBerlakuSkt: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Status Terdaftar</label>
            <select
              value={editForm.statusSkt}
              onChange={(e) => setEditForm({ ...editForm, statusSkt: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="Aktif">Aktif</option>
              <option value="Proses Perpanjangan">Proses Perpanjangan</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Kadaluarsa">Kadaluarsa</option>
            </select>
          </div>
        </div>
      </AppleModal>
    </div>
  );
}

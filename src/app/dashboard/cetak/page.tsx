'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppSettingsData,
  LogCetakItem,
  MonitoringItem,
  PembinaanItem,
  RegisteredOrmas,
} from '@/types/dashboard';
import {
  buildPrintHtmlForTemplate,
  exportTemplateToXlsx,
  OrmasDetailPayload,
  PrintTemplateKey,
} from '@/lib/printTemplates';
import { canPrintOfficialSkt, MIMIKA_DISTRICTS } from '@/lib/menosidak';
import { printHtmlContent } from '@/utils/exportUtils';

const TEMPLATES: Array<{
  key: PrintTemplateKey;
  title: string;
  desc: string;
  needsSpecificOrmas: boolean;
  supportsXlsx: boolean;
}> = [
  {
    key: 'profil',
    title: 'Profil Ormas',
    desc: 'Identitas lengkap, pengurus, dokumen legalitas & QR Code digital (PDF).',
    needsSpecificOrmas: true,
    supportsXlsx: false,
  },
  {
    key: 'rekap',
    title: 'Rekapitulasi Data Ormas',
    desc: 'Daftar rekap lengkap dengan filter distrik, bidang & status.',
    needsSpecificOrmas: false,
    supportsXlsx: true,
  },
  {
    key: 'kartu',
    title: 'Kartu Identitas Ormas',
    desc: 'Kartu identitas internal ukuran standar lengkap dengan QR Code.',
    needsSpecificOrmas: true,
    supportsXlsx: false,
  },
  {
    key: 'verifikasi',
    title: 'Hasil Verifikasi & Validasi',
    desc: 'Checklist dokumen persyaratan dan Berita Acara Verifikasi (PDF).',
    needsSpecificOrmas: true,
    supportsXlsx: false,
  },
  {
    key: 'monitoring',
    title: 'Laporan Monitoring',
    desc: 'Hasil kunjungan lapangan, temuan & rekomendasi tindak lanjut (PDF).',
    needsSpecificOrmas: false,
    supportsXlsx: false,
  },
  {
    key: 'skt',
    title: 'Surat Tanda Terdaftar Organisasi',
    desc: 'Pencatatan resmi dengan validasi status terverifikasi & kewenangan.',
    needsSpecificOrmas: true,
    supportsXlsx: false,
  },
  {
    key: 'statistik',
    title: 'Laporan Statistik',
    desc: 'Rasio aktif/proses, sebaran distrik, bidang & kelengkapan data.',
    needsSpecificOrmas: false,
    supportsXlsx: true,
  },
  {
    key: 'pembinaan',
    title: 'Riwayat Pembinaan',
    desc: 'Catatan kronologis pembinaan, konsultasi, pengaduan & mediasi.',
    needsSpecificOrmas: false,
    supportsXlsx: true,
  },
];

const DEFAULT_SETTINGS: AppSettingsData = {
  id: 'default',
  namaInstansi: 'Badan Kesatuan Bangsa dan Politik Kabupaten Mimika',
  alamatKantor: 'Kantor Bakesbangpol Kabupaten Mimika, Papua Tengah',
  teleponKontak: '',
  emailLayanan: 'kesbangpol@mimikakab.go.id',
  jamLayanan: 'Senin–Jumat, 08.00–16.00 WIT',
  namaKepalaBadan: 'Kepala Badan Kesbangpol Kabupaten Mimika',
  nipKepalaBadan: '19850423 201001 1 002',
  jabatanPenandatangan: 'Kepala Badan Kesatuan Bangsa dan Politik',
  batasPengingatHari: 60,
  batasPemutakhiranHari: 180,
};

function CetakModuleContent() {
  const searchParams = useSearchParams();
  const initialTemplate = (searchParams.get('template') as PrintTemplateKey) || 'profil';
  const initialOrmasId = searchParams.get('ormasId') || '';

  const [activeTab, setActiveTab] = useState<'studio' | 'audit'>('studio');
  const [selectedTemplate, setSelectedTemplate] = useState<PrintTemplateKey>(
    TEMPLATES.some((t) => t.key === initialTemplate) ? initialTemplate : 'profil'
  );
  const [selectedOrmasId, setSelectedOrmasId] = useState<string>(initialOrmasId);
  const [filterDistrik, setFilterDistrik] = useState<string>('all');
  const [filterBidang, setFilterBidang] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterYear, setFilterYear] = useState<string>('all');

  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [selectedOrmasDetail, setSelectedOrmasDetail] = useState<OrmasDetailPayload | null>(null);
  const [monitoringList, setMonitoringList] = useState<MonitoringItem[]>([]);
  const [pembinaanList, setPembinaanList] = useState<PembinaanItem[]>([]);
  const [settings, setSettings] = useState<AppSettingsData>(DEFAULT_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<LogCetakItem[]>([]);
  const [nextNomor, setNextNomor] = useState<string>('DOK/001/KESBANGPOL-MK/2026');
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionError, setActionError] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);

  const [currentUser, setCurrentUser] = useState<{
    id?: string;
    nama?: string;
    role?: string;
  }>({ nama: 'Administrator Utama', role: 'superadmin' });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    let active = true;
    async function loadBase() {
      try {
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('kesbangpol_user');
            if (raw && active) setCurrentUser(JSON.parse(raw));
          } catch {
            // Abaikan parse error
          }
        }
        const [ormasRes, monRes, pbnRes, setRes] = await Promise.all([
          fetch('/api/ormas', { cache: 'no-store' }),
          fetch('/api/monitoring', { cache: 'no-store' }),
          fetch('/api/pembinaan', { cache: 'no-store' }),
          fetch('/api/pengaturan', { cache: 'no-store' }),
        ]);
        const [ormasJson, monJson, pbnJson, setJson] = await Promise.all([
          ormasRes.json(),
          monRes.json(),
          pbnRes.json(),
          setRes.json(),
        ]);

        if (!active) return;

        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          const list = ormasJson.data as RegisteredOrmas[];
          setOrmasList(list);
          setSelectedOrmasId((prev) => (prev || (list[0]?.id ?? '')));
        }
        if (monJson.success && Array.isArray(monJson.data)) {
          setMonitoringList(monJson.data as MonitoringItem[]);
        }
        if (pbnJson.success && Array.isArray(pbnJson.data)) {
          setPembinaanList(pbnJson.data as PembinaanItem[]);
        }
        if (setJson.success && setJson.data) {
          setSettings(setJson.data as AppSettingsData);
        }
      } catch (err) {
        console.error('Gagal memuat data modul cetak:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadBase();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/cetak', { cache: 'no-store' }).then((r) => r.json()),
      fetch(`/api/cetak?nextNumberFor=${encodeURIComponent(selectedTemplate)}`, {
        cache: 'no-store',
      }).then((r) => r.json()),
    ])
      .then(([logsJson, numJson]) => {
        if (!active) return;
        if (logsJson.success && Array.isArray(logsJson.data)) {
          setAuditLogs(logsJson.data as LogCetakItem[]);
        }
        if (numJson.success && numJson.nextNomor) {
          setNextNomor(numJson.nextNomor);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedTemplate]);

  useEffect(() => {
    if (!selectedOrmasId) return;

    let active = true;
    fetch(`/api/ormas/${encodeURIComponent(selectedOrmasId)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success && json.data) {
          setSelectedOrmasDetail(json.data as OrmasDetailPayload);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedOrmasId]);

  const effectiveOrmasDetail = selectedOrmasId ? selectedOrmasDetail : null;

  const bidangOptions = useMemo(() => {
    return Array.from(new Set(ormasList.map((o) => o.jenisOrmas).filter(Boolean))).sort();
  }, [ormasList]);

  const filteredOrmas = useMemo(() => {
    return ormasList.filter((o) => {
      if (filterDistrik !== 'all' && (o.distrik || 'Mimika Baru') !== filterDistrik) return false;
      if (filterBidang !== 'all' && o.jenisOrmas !== filterBidang) return false;
      if (filterStatus === 'resmi' && o.status !== 'Resmi') return false;
      if (filterStatus === 'proses' && o.status === 'Resmi') return false;
      if (filterYear !== 'all') {
        const yearText = `${o.tanggalPendirian || ''} ${o.tanggalTerbitSkt || ''} ${o.updatedAt || ''}`;
        if (!yearText.includes(filterYear)) return false;
      }
      return true;
    });
  }, [ormasList, filterDistrik, filterBidang, filterStatus, filterYear]);

  const activeTemplateConfig =
    TEMPLATES.find((t) => t.key === selectedTemplate) || TEMPLATES[0];

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    parts.push(filterDistrik === 'all' ? 'Seluruh Kab. Mimika' : `Distrik ${filterDistrik}`);
    if (filterBidang !== 'all') parts.push(filterBidang);
    if (filterStatus !== 'all') parts.push(filterStatus === 'resmi' ? 'Resmi' : 'Dalam Proses');
    if (filterYear !== 'all') parts.push(`Tahun ${filterYear}`);
    return parts.join(' · ');
  }, [filterDistrik, filterBidang, filterStatus, filterYear]);

  // Validasi ketat template surat terdaftar resmi (Spec 4.1 #6)
  const sktBlockedReason = useMemo(() => {
    if (selectedTemplate !== 'skt') return '';
    if (!canPrintOfficialSkt(currentUser?.role)) {
      return 'Peran akun Anda tidak berwenang mencetak Surat Tanda Terdaftar resmi.';
    }
    if (!effectiveOrmasDetail) {
      return 'Pilih organisasi terlebih dahulu untuk menerbitkan Surat Tanda Terdaftar.';
    }
    if (!effectiveOrmasDetail.isVerified) {
      return 'Cetak surat resmi diblokir oleh aturan validasi: status verifikasi Ormas ini belum disetujui / syarat legalitas belum terpenuhi.';
    }
    return '';
  }, [selectedTemplate, currentUser?.role, effectiveOrmasDetail]);

  useEffect(() => {
    let active = true;

    if (activeTemplateConfig.needsSpecificOrmas && !effectiveOrmasDetail) {
      return;
    }

    buildPrintHtmlForTemplate({
      template: selectedTemplate,
      nomorDokumen: nextNomor,
      settings,
      ormasList: filteredOrmas,
      selectedOrmasDetail: effectiveOrmasDetail,
      monitoringList,
      pembinaanList,
      filterSummary,
    }).then((html) => {
      if (active) setPreviewHtml(html);
    });

    return () => {
      active = false;
    };
  }, [
    selectedTemplate,
    activeTemplateConfig.needsSpecificOrmas,
    nextNomor,
    settings,
    filteredOrmas,
    effectiveOrmasDetail,
    monitoringList,
    pembinaanList,
    filterSummary,
  ]);

  const effectivePreviewHtml =
    activeTemplateConfig.needsSpecificOrmas && !effectiveOrmasDetail ? '' : previewHtml;

  const refreshAuditLogs = async (templateKey: PrintTemplateKey) => {
    try {
      const [logsRes, numRes] = await Promise.all([
        fetch('/api/cetak', { cache: 'no-store' }),
        fetch(`/api/cetak?nextNumberFor=${encodeURIComponent(templateKey)}`, { cache: 'no-store' }),
      ]);
      const logsJson = await logsRes.json();
      const numJson = await numRes.json();
      if (logsJson.success && Array.isArray(logsJson.data)) {
        setAuditLogs(logsJson.data as LogCetakItem[]);
      }
      if (numJson.success && numJson.nextNomor) {
        setNextNomor(numJson.nextNomor);
      }
    } catch {
      // Abaikan
    }
  };

  const recordPrintAudit = async (format: 'PDF' | 'XLSX' | 'PRINT'): Promise<boolean> => {
    setActionError('');
    try {
      const res = await fetch('/api/cetak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser?.id || null,
          namaUser: currentUser?.nama || 'Petugas Kesbangpol',
          peranUser: currentUser?.role || 'superadmin',
          jenisDokumen: selectedTemplate,
          formatKeluaran: format,
          ormasId: activeTemplateConfig.needsSpecificOrmas ? selectedOrmasId : undefined,
          namaOrmas: activeTemplateConfig.needsSpecificOrmas
            ? effectiveOrmasDetail?.namaOrmas
            : undefined,
          ringkasanFilter: filterSummary,
          customNomorDokumen: nextNomor,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setActionError(json.message || 'Pencetakan ditolak sistem audit.');
        return false;
      }
      await refreshAuditLogs(selectedTemplate);
      return true;
    } catch {
      setActionError('Gagal mencatat riwayat cetak ke audit log.');
      return false;
    }
  };

  const handlePrintOrPdf = async (mode: 'PDF' | 'PRINT') => {
    if (sktBlockedReason) {
      setActionError(sktBlockedReason);
      return;
    }
    if (!effectivePreviewHtml) return;
    const ok = await recordPrintAudit(mode);
    if (!ok) return;

    printHtmlContent(effectivePreviewHtml);
    showToast(`Dokumen ${activeTemplateConfig.title} disiapkan (${mode}) & dicatat di log audit.`);
  };

  const handleExportXlsx = async () => {
    if (!activeTemplateConfig.supportsXlsx) return;
    const ok = await recordPrintAudit('XLSX');
    if (!ok) return;

    exportTemplateToXlsx({
      template: selectedTemplate,
      nomorDokumen: nextNomor,
      settings,
      ormasList: filteredOrmas,
      selectedOrmasDetail: effectiveOrmasDetail,
      monitoringList,
      pembinaanList,
      filterSummary,
    });
    showToast('File Excel (.xlsx) berhasil diunduh & dicatat di log audit.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            Cetak Dokumen &amp; Laporan
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            Pilih template, sesuaikan filter, lalu unduh PDF atau Excel.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[12px] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-[#0071E3] text-white'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            Template ({TEMPLATES.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-[#0071E3] text-white'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            Riwayat ({auditLogs.length})
          </button>
        </div>
      </div>

      {activeTab === 'studio' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Panel: Compact Template List + Dynamic Filters */}
          <div className="lg:col-span-4 space-y-3.5">
            <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-3 space-y-1">
              <p className="text-[11px] font-medium text-[#86868B] px-2 pb-1">
                Jenis Dokumen
              </p>
              <div className="space-y-0.5">
                {TEMPLATES.map((tpl, idx) => {
                  const active = selectedTemplate === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        setActionError('');
                        setSelectedTemplate(tpl.key);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-[13px] transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-[#0071E3]/[0.09] dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] font-semibold'
                          : 'text-[#1D1D1F] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/[0.05] font-medium'
                      }`}
                    >
                      <span className="truncate">{idx + 1}. {tpl.title}</span>
                      {tpl.supportsXlsx && (
                        <span className="text-[10px] font-normal text-[#86868B] shrink-0">PDF/XLSX</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Filter Box */}
            <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                Parameter &amp; Filter Data
              </p>

              {activeTemplateConfig.needsSpecificOrmas || selectedTemplate === 'monitoring' || selectedTemplate === 'pembinaan' ? (
                <div>
                  <label className="block text-[11.5px] font-medium text-[#6E6E73] mb-1">
                    {activeTemplateConfig.needsSpecificOrmas ? 'Pilih Ormas Target' : 'Filter Ormas (Opsional)'}
                  </label>
                  <select
                    value={selectedOrmasId}
                    onChange={(e) => {
                      setActionError('');
                      setSelectedOrmasId(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12.5px] outline-none cursor-pointer"
                  >
                    {!activeTemplateConfig.needsSpecificOrmas && (
                      <option value="">Semua Organisasi</option>
                    )}
                    {ormasList.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.namaOrmas}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {!activeTemplateConfig.needsSpecificOrmas && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#86868B] mb-1">Distrik</label>
                    <select
                      value={filterDistrik}
                      onChange={(e) => setFilterDistrik(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12px] outline-none cursor-pointer"
                    >
                      <option value="all">Semua Distrik</option>
                      {MIMIKA_DISTRICTS.map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#86868B] mb-1">Bidang</label>
                    <select
                      value={filterBidang}
                      onChange={(e) => setFilterBidang(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12px] outline-none cursor-pointer"
                    >
                      <option value="all">Semua Bidang</option>
                      {bidangOptions.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#86868B] mb-1">Status</label>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12px] outline-none cursor-pointer"
                    >
                      <option value="all">Semua Status</option>
                      <option value="resmi">Resmi / Aktif</option>
                      <option value="proses">Dalam Proses</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#86868B] mb-1">Tahun</label>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12px] outline-none cursor-pointer"
                    >
                      <option value="all">Semua Tahun</option>
                      <option value="2026">2026</option>
                      <option value="2025">2025</option>
                      <option value="2024">2024</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="pt-1 text-[11px] text-[#86868B]">
                Nomor Naskah Otomatis: <strong className="font-mono text-[#1D1D1F] dark:text-white">{nextNomor}</strong>
              </div>
            </div>
          </div>

          {/* Right Panel: Live Print Preview + Action Buttons */}
          <div className="lg:col-span-8 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden flex flex-col">
            <div className="p-4 sm:px-5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Pratinjau Dokumen — {activeTemplateConfig.title}
                </h2>
                <p className="text-[11.5px] text-[#86868B]">
                  {effectiveOrmasDetail && activeTemplateConfig.needsSpecificOrmas
                    ? `${effectiveOrmasDetail.namaOrmas} · ${effectiveOrmasDetail.isVerified ? 'Terverifikasi' : 'Belum Diverifikasi (Watermark Otomatis)'}`
                    : `${filteredOrmas.length} data terpilih (${filterSummary})`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeTemplateConfig.supportsXlsx && (
                  <button
                    type="button"
                    onClick={handleExportXlsx}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158] hover:bg-[#34C759]/20 transition-colors cursor-pointer"
                  >
                    Unduh Excel (.xlsx)
                  </button>
                )}

                <button
                  type="button"
                  disabled={Boolean(sktBlockedReason) || !effectivePreviewHtml}
                  onClick={() => handlePrintOrPdf('PDF')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Simpan PDF / Cetak
                </button>
              </div>
            </div>

            {(sktBlockedReason || actionError) && (
              <div className="m-4 mb-0 rounded-xl border border-[#FF3B30]/25 bg-[#FF3B30]/[0.08] px-4 py-3 text-[12.5px] font-medium text-[#D70015] dark:text-[#FF6961]">
                {sktBlockedReason || actionError}
              </div>
            )}

            <div className="p-4 sm:p-5 bg-[#F5F5F7] dark:bg-[#111113] flex-1 min-h-[620px]">
              {isLoading ? (
                <div className="h-[580px] flex items-center justify-center text-[13px] text-[#86868B]">
                  Menyiapkan pratinjau dokumen...
                </div>
              ) : !effectivePreviewHtml ? (
                <div className="h-[580px] flex items-center justify-center text-[13px] text-[#86868B]">
                  Pilih organisasi untuk menampilkan pratinjau dokumen.
                </div>
              ) : (
                <iframe
                  ref={previewIframeRef}
                  title="Pratinjau Cetak MENOSIDAK KANDA"
                  srcDoc={effectivePreviewHtml}
                  className="w-full h-[600px] bg-white rounded-xl border border-black/[0.08] shadow-xs"
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Log Audit Pencetakan Table */
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
          <div className="p-4 sm:px-5 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Jejak Audit Pencetakan Dokumen (`log_cetak`)
              </h2>
              <p className="text-[12px] text-[#86868B]">
                Seluruh aktivitas unduh PDF, ekspor Excel, dan cetak dokumen terekam otomatis.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
                <tr>
                  <th className="py-3 px-5 font-medium">Waktu</th>
                  <th className="py-3 px-4 font-medium">Nomor Dokumen</th>
                  <th className="py-3 px-4 font-medium">Template &amp; Format</th>
                  <th className="py-3 px-4 font-medium">Objek / Filter</th>
                  <th className="py-3 px-4 font-medium">Petugas Pencetak</th>
                  <th className="py-3 px-5 font-medium">Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#86868B]">
                      Belum ada riwayat pencetakan tercatat.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-5 text-[12px] text-[#6E6E73] whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 font-mono text-[12px] text-[#1D1D1F] dark:text-white whitespace-nowrap">
                        {log.nomorDokumen}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium capitalize">{log.jenisDokumen}</span>
                        <span className="ml-2 text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[#0071E3]/10 text-[#0071E3]">
                          {log.formatKeluaran}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#6E6E73]">
                        {log.namaOrmas || log.ringkasanFilter || '-'}
                      </td>
                      <td className="py-3 px-4 text-[12px]">
                        <p className="font-medium text-[#1D1D1F] dark:text-white">{log.namaUser}</p>
                        <p className="text-[11px] text-[#86868B]">{log.peranUser}</p>
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <TableBadge
                          status={log.statusVerifikasi === 'Terverifikasi' ? 'disetujui' : 'proses'}
                          label={log.statusVerifikasi || 'Terverifikasi'}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

export default function CetakDokumenPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[13px] text-[#86868B]">
          Memuat modul Cetak Dokumen &amp; Laporan...
        </div>
      }
    >
      <CetakModuleContent />
    </Suspense>
  );
}

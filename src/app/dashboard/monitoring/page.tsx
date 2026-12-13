'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import MonitoringKegiatanPanel from '@/components/dashboard/MonitoringKegiatanPanel';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { MonitoringItem, RegisteredOrmas } from '@/types/dashboard';
import { compressDocument } from '@/utils/fileCompression';
import { MAX_IMAGE_DATAURL_CHARS, validateClientUploadFile } from '@/lib/uploadLimits';

const DEFAULT_CHECKLIST = {
  papanNamaSekretariat: true,
  pengurusAktifDitemui: true,
  administrasiTertib: true,
  kegiatanSesuaiAdArt: true,
};

type ChecklistState = typeof DEFAULT_CHECKLIST;

function parseChecklist(raw: string | null): ChecklistState {
  if (!raw) return DEFAULT_CHECKLIST;
  try {
    const parsed = JSON.parse(raw) as Partial<ChecklistState>;
    return {
      papanNamaSekretariat: Boolean(parsed.papanNamaSekretariat),
      pengurusAktifDitemui: Boolean(parsed.pengurusAktifDitemui),
      administrasiTertib: Boolean(parsed.administrasiTertib),
      kegiatanSesuaiAdArt: Boolean(parsed.kegiatanSesuaiAdArt),
    };
  } catch {
    return DEFAULT_CHECKLIST;
  }
}

export default function MonitoringEvaluasiPage() {
  const [activeTab, setActiveTab] = useState<'kegiatan' | 'lapangan'>('kegiatan');
  const [items, setItems] = useState<MonitoringItem[]>([]);
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | MonitoringItem['status']>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [photoCompressionNote, setPhotoCompressionNote] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<MonitoringItem | null>(null);

  const [form, setForm] = useState({
    ormasId: '',
    tanggalMonitoring: new Date().toISOString().slice(0, 10),
    lokasi: '',
    timMonitoring: 'Tim Monitoring Bakesbangpol Mimika',
    kondisiOrganisasi: 'Aktif Berjalan',
    kondisiKepengurusan: 'Lengkap & Sesuai SK',
    aktivitasTerpantau: '',
    temuanMasalah: '',
    rekomendasi: '',
    fotoDokumentasi: '',
    status: 'terlaksana' as MonitoringItem['status'],
    checklist: { ...DEFAULT_CHECKLIST },
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadAll = async () => {
    try {
      const [monRes, ormasRes] = await Promise.all([
        fetch('/api/monitoring', { cache: 'no-store' }),
        fetch('/api/ormas', { cache: 'no-store' }),
      ]);
      const monJson = await monRes.json();
      const ormasJson = await ormasRes.json();
      if (monJson.success && Array.isArray(monJson.data)) {
        setItems(monJson.data as MonitoringItem[]);
      }
      if (ormasJson.success && Array.isArray(ormasJson.data)) {
        setOrmasList(ormasJson.data as RegisteredOrmas[]);
      }
    } catch (err) {
      console.error('Gagal memuat monitoring:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'lapangan' || tabParam === 'kegiatan') {
        window.setTimeout(() => {
          if (active) setActiveTab(tabParam);
        }, 0);
      }
    }
    Promise.all([
      fetch('/api/monitoring', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/ormas', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([monJson, ormasJson]) => {
        if (!active) return;
        if (monJson.success && Array.isArray(monJson.data)) {
          setItems(monJson.data as MonitoringItem[]);
        }
        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          setOrmasList(ormasJson.data as RegisteredOrmas[]);
        }
      })
      .catch((err) => console.error('Gagal memuat monitoring:', err))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectOrmas = (ormasId: string) => {
    const found = ormasList.find((o) => o.id === ormasId);
    setForm((prev) => ({
      ...prev,
      ormasId,
      lokasi: found ? found.alamat : prev.lokasi,
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError('');
    setPhotoCompressionNote('');

    const validation = validateClientUploadFile(file, 'image-only');
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    try {
      const res = await compressDocument(file, { preset: 'compact' });
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
        reader.readAsDataURL(res.file);
      });
      if (dataUrl.length > MAX_IMAGE_DATAURL_CHARS) {
        setFormError('Ukuran foto sesudah kompresi masih terlalu besar (maks. 800 KB).');
        return;
      }
      setForm((prev) => ({ ...prev, fotoDokumentasi: dataUrl }));
      setPhotoCompressionNote(
        `Terkompresi: ${res.originalSizeFormatted} → ${res.compressedSizeFormatted}${
          res.ratio > 0 ? ` (Hemat ${res.ratio}%)` : ''
        }`
      );
    } catch {
      setFormError('Gagal memproses foto dokumentasi. Pastikan format JPG, PNG, atau WEBP valid.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.ormasId || !form.tanggalMonitoring || !form.lokasi.trim()) {
      setFormError('Pilih Ormas, tanggal kunjungan, dan lokasi monitoring.');
      return;
    }

    setIsSaving(true);
    try {
      const storedUser = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
      const activeUser = storedUser ? JSON.parse(storedUser) : null;

      const res = await fetch('/api/monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          checklistJson: JSON.stringify(form.checklist),
          dibuatOleh: activeUser?.nama || 'Petugas Kesbangpol',
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setFormError(json.message || 'Gagal menyimpan laporan monitoring.');
        return;
      }

      setShowAddModal(false);
      setPhotoCompressionNote('');
      setForm({
        ormasId: '',
        tanggalMonitoring: new Date().toISOString().slice(0, 10),
        lokasi: '',
        timMonitoring: 'Tim Monitoring Bakesbangpol Mimika',
        kondisiOrganisasi: 'Aktif Berjalan',
        kondisiKepengurusan: 'Lengkap & Sesuai SK',
        aktivitasTerpantau: '',
        temuanMasalah: '',
        rekomendasi: '',
        fotoDokumentasi: '',
        status: 'terlaksana',
        checklist: { ...DEFAULT_CHECKLIST },
      });
      await loadAll();
      showToast('Hasil monitoring & evaluasi Ormas berhasil disimpan.');
    } catch {
      setFormError('Terjadi kesalahan jaringan saat menyimpan data.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusUpdate = async (item: MonitoringItem, nextStatus: MonitoringItem['status']) => {
    try {
      const res = await fetch('/api/monitoring', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || 'Gagal memperbarui status.');
        return;
      }
      await loadAll();
      showToast(`Status monitoring "${item.namaOrmas}" diperbarui.`);
    } catch {
      showToast('Gagal memperbarui status.');
    }
  };

  const counts = useMemo(() => {
    return {
      total: items.length,
      terlaksana: items.filter((i) => i.status === 'terlaksana').length,
      dijadwalkan: items.filter((i) => i.status === 'dijadwalkan').length,
      tindakLanjut: items.filter((i) => i.status === 'perlu_tindak_lanjut').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.namaOrmas.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q) ||
        item.timMonitoring.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchTerm]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            {activeTab === 'kegiatan' ? 'Monitoring Laporan Kegiatan' : 'Monitoring Lapangan'}
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            {activeTab === 'kegiatan'
              ? 'Pantau, tinjau, dan verifikasi laporan kegiatan yang dikirimkan oleh Ormas.'
              : 'Jadwal kunjungan, hasil pemeriksaan, dan tindak lanjut lapangan Ormas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'lapangan' && (
            <>
              <Link
                href="/dashboard/cetak?template=monitoring"
                className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors"
              >
                Cetak Laporan
              </Link>
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setShowAddModal(true);
                }}
                className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] text-white transition-colors cursor-pointer"
              >
                + Tambah Monitoring
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Switch: Monitoring Laporan Kegiatan vs Monitoring Lapangan */}
      <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
        <button
          type="button"
          onClick={() => setActiveTab('kegiatan')}
          className={`px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
            activeTab === 'kegiatan'
              ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
              : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
          }`}
        >
          Laporan Kegiatan Ormas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('lapangan')}
          className={`px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
            activeTab === 'lapangan'
              ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
              : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
          }`}
        >
          Monitoring Lapangan ({counts.total})
        </button>
      </div>

      {activeTab === 'kegiatan' ? (
        <MonitoringKegiatanPanel embedded />
      ) : (
        <>
          {/* Toolbar with Inline Counts */}
          <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `Semua (${counts.total})` },
            { id: 'dijadwalkan', label: `Dijadwalkan (${counts.dijadwalkan})` },
            { id: 'terlaksana', label: `Terlaksana (${counts.terlaksana})` },
            { id: 'perlu_tindak_lanjut', label: `Tindak Lanjut (${counts.tindakLanjut})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | MonitoringItem['status'])}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Cari Ormas atau lokasi..."
          className="w-full sm:w-64 px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:border-[#0071E3] outline-none"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
              <tr>
                <th className="py-3 px-5 font-medium">Organisasi</th>
                <th className="py-3 px-4 font-medium">Tanggal &amp; Lokasi</th>
                <th className="py-3 px-4 font-medium">Kondisi</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B]">
                    Memuat data monitoring lapangan...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B]">
                    Belum ada catatan monitoring &amp; evaluasi. Klik tombol &ldquo;+ Jadwal / Hasil Monitoring&rdquo; untuk memulai.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedDetail(item)}
                    className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03] cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#1D1D1F] dark:text-white">{item.namaOrmas}</p>
                      <p className="text-[11px] text-[#86868B] mt-0.5">Tim: {item.timMonitoring}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[12px]">
                      <p className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7]">{item.tanggalMonitoring}</p>
                      <p className="text-[#6E6E73] truncate max-w-xs">{item.lokasi}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[12px]">
                      <p className="text-[#1D1D1F] dark:text-white">{item.kondisiOrganisasi}</p>
                      <p className="text-[11px] text-[#86868B]">{item.kondisiKepengurusan}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <TableBadge
                        status={
                          item.status === 'terlaksana'
                            ? 'disetujui'
                            : item.status === 'perlu_tindak_lanjut'
                            ? 'proses'
                            : 'menunggu'
                        }
                        label={
                          item.status === 'terlaksana'
                            ? 'Terlaksana'
                            : item.status === 'perlu_tindak_lanjut'
                            ? 'Tindak Lanjut'
                            : 'Dijadwalkan'
                        }
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDetail(item);
                        }}
                        title={`Lihat Berita Acara ${item.namaOrmas}`}
                        aria-label={`Lihat Berita Acara ${item.namaOrmas}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/10 dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* Modal Tambah Monitoring */}
      <AppleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Instrumen Monitoring & Evaluasi"
        subtitle="Catat jadwal kunjungan lapangan, temuan pemeriksaan, dokumentasi, dan rekomendasi."
        maxWidth="xl"
        asForm
        onSubmit={handleCreate}
        footer={
          <>
            <button type="button" onClick={() => setShowAddModal(false)} className={APPLE_MODAL_BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={isSaving} className={APPLE_MODAL_BTN_PRIMARY}>
              {isSaving ? 'Menyimpan...' : 'Simpan Berita Acara'}
            </button>
          </>
        }
      >
        {formError && <div className={APPLE_MODAL_ERROR}>{formError}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Ormas Target <span className="text-[#FF3B30]">*</span>
            </label>
            <select
              required
              value={form.ormasId}
              onChange={(e) => handleSelectOrmas(e.target.value)}
              className={APPLE_MODAL_SELECT}
            >
              <option value="">Pilih Ormas</option>
              {ormasList.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.namaOrmas}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Tanggal Kunjungan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="date"
              required
              value={form.tanggalMonitoring}
              onChange={(e) => setForm({ ...form, tanggalMonitoring: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Lokasi Sekretariat / Lapangan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.lokasi}
              onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
              placeholder="Alamat lokasi monitoring"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Tim Monitoring</label>
            <input
              type="text"
              value={form.timMonitoring}
              onChange={(e) => setForm({ ...form, timMonitoring: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        {/* Checklist Instrumen Lapangan */}
        <div className="p-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.05] space-y-2">
          <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white">
            Instrumen Pemeriksaan Lapangan
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
            {[
              { key: 'papanNamaSekretariat', label: 'Sekretariat & Papan Nama Terpasang' },
              { key: 'pengurusAktifDitemui', label: 'Pengurus Aktif Ditemui di Lokasi' },
              { key: 'administrasiTertib', label: 'Buku Administrasi & Agenda Tertib' },
              { key: 'kegiatanSesuaiAdArt', label: 'Kegiatan Berjalan Sesuai AD/ART' },
            ].map((chk) => (
              <label key={chk.key} className="flex items-center gap-2 cursor-pointer text-[#424245] dark:text-[#E5E5EA]">
                <input
                  type="checkbox"
                  checked={form.checklist[chk.key as keyof ChecklistState]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      checklist: {
                        ...form.checklist,
                        [chk.key]: e.target.checked,
                      },
                    })
                  }
                  className="rounded accent-[#0071E3]"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Kondisi Organisasi</label>
            <select
              value={form.kondisiOrganisasi}
              onChange={(e) => setForm({ ...form, kondisiOrganisasi: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="Aktif Berjalan">Aktif Berjalan</option>
              <option value="Kurang Aktif">Kurang Aktif</option>
              <option value="Vakum / Tidak Ditemukan">Vakum / Tidak Ditemukan</option>
            </select>
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Kepengurusan</label>
            <select
              value={form.kondisiKepengurusan}
              onChange={(e) => setForm({ ...form, kondisiKepengurusan: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="Lengkap & Sesuai SK">Lengkap &amp; Sesuai SK</option>
              <option value="Perlu Pemutakhiran Pengurus">Perlu Pemutakhiran Pengurus</option>
              <option value="Masa Bakti Berakhir">Masa Bakti Berakhir</option>
            </select>
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Status Kunjungan</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as MonitoringItem['status'] })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="terlaksana">Terlaksana</option>
              <option value="dijadwalkan">Dijadwalkan</option>
              <option value="perlu_tindak_lanjut">Perlu Tindak Lanjut</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Aktivitas Terpantau</label>
            <textarea
              rows={2}
              value={form.aktivitasTerpantau}
              onChange={(e) => setForm({ ...form, aktivitasTerpantau: e.target.value })}
              placeholder="Ringkasan kegiatan organisasi"
              className={`${APPLE_MODAL_INPUT} resize-none`}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Temuan / Kendala</label>
            <textarea
              rows={2}
              value={form.temuanMasalah}
              onChange={(e) => setForm({ ...form, temuanMasalah: e.target.value })}
              placeholder="Catatan temuan di lapangan"
              className={`${APPLE_MODAL_INPUT} resize-none`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
          <div>
            <label className={APPLE_MODAL_LABEL}>Rekomendasi Pembinaan</label>
            <input
              type="text"
              value={form.rekomendasi}
              onChange={(e) => setForm({ ...form, rekomendasi: e.target.value })}
              placeholder="Saran atau tindak lanjut pembinaan"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Foto Dokumentasi (Opsional · Maks. 5 MB)
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={handlePhotoUpload}
              className="block w-full text-[12px] text-[#6E6E73] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-[11.5px] file:font-medium file:bg-[#0071E3]/10 file:text-[#0071E3] cursor-pointer"
            />
            <p className="text-[11px] text-[#86868B] mt-1">
              {photoCompressionNote || 'Format JPG, PNG, atau WEBP — dikompres otomatis maksimal ~240 KB.'}
            </p>
            {form.fotoDokumentasi && (
              <div className="mt-2 flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.fotoDokumentasi}
                  alt="Pratinjau foto monitoring"
                  className="w-16 h-12 rounded-lg object-cover border border-black/[0.06] dark:border-white/[0.08]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, fotoDokumentasi: '' }));
                    setPhotoCompressionNote('');
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#D70015] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 cursor-pointer"
                >
                  Hapus Foto
                </button>
              </div>
            )}
          </div>
        </div>
      </AppleModal>

      {/* Detail Berita Acara Modal */}
      <AppleModal
        isOpen={Boolean(selectedDetail)}
        onClose={() => setSelectedDetail(null)}
        title={`Berita Acara: ${selectedDetail?.namaOrmas || ''}`}
        subtitle={`Tanggal ${selectedDetail?.tanggalMonitoring || ''} · ${selectedDetail?.timMonitoring || ''}`}
        maxWidth="lg"
        footer={
          selectedDetail ? (
            <>
              <Link
                href={`/dashboard/cetak?template=monitoring&ormasId=${selectedDetail.ormasId}`}
                className={APPLE_MODAL_BTN_SECONDARY}
              >
                Cetak PDF Berita Acara
              </Link>
              <button
                type="button"
                onClick={() => handleStatusUpdate(selectedDetail, 'terlaksana')}
                className={APPLE_MODAL_BTN_PRIMARY}
              >
                Tandai Selesai / Terlaksana
              </button>
            </>
          ) : undefined
        }
      >
        {selectedDetail && (
          <div className="space-y-4 text-[13px]">
            <div className="grid grid-cols-2 gap-3 bg-[#F5F5F7] dark:bg-white/[0.06] rounded-2xl p-4">
              <div>
                <p className="text-[11px] text-[#86868B]">Kondisi Organisasi</p>
                <p className="font-medium mt-0.5">{selectedDetail.kondisiOrganisasi}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#86868B]">Kepengurusan</p>
                <p className="font-medium mt-0.5">{selectedDetail.kondisiKepengurusan}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] text-[#86868B]">Lokasi Kunjungan</p>
                <p className="mt-0.5">{selectedDetail.lokasi}</p>
              </div>
            </div>

            {(() => {
              const chk = parseChecklist(selectedDetail.checklistJson);
              return (
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-[#86868B]">Checklist Lapangan</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[12px]">
                    <p>{chk.papanNamaSekretariat ? '✓' : '✕'} Sekretariat &amp; Papan Nama</p>
                    <p>{chk.pengurusAktifDitemui ? '✓' : '✕'} Pengurus Aktif Ditemui</p>
                    <p>{chk.administrasiTertib ? '✓' : '✕'} Administrasi Tertib</p>
                    <p>{chk.kegiatanSesuaiAdArt ? '✓' : '✕'} Kegiatan Sesuai AD/ART</p>
                  </div>
                </div>
              );
            })()}

            {selectedDetail.aktivitasTerpantau && (
              <div>
                <p className="text-[11px] text-[#86868B]">Aktivitas Terpantau</p>
                <p className="mt-0.5">{selectedDetail.aktivitasTerpantau}</p>
              </div>
            )}

            {selectedDetail.temuanMasalah && (
              <div>
                <p className="text-[11px] text-[#86868B]">Temuan Masalah</p>
                <p className="mt-0.5">{selectedDetail.temuanMasalah}</p>
              </div>
            )}

            {selectedDetail.rekomendasi && (
              <div>
                <p className="text-[11px] text-[#86868B]">Rekomendasi Pembinaan</p>
                <p className="mt-0.5 font-medium text-[#0071E3] dark:text-[#0A84FF]">
                  {selectedDetail.rekomendasi}
                </p>
              </div>
            )}

            {selectedDetail.fotoDokumentasi && (
              <div>
                <p className="text-[11px] text-[#86868B] mb-1.5">Foto Dokumentasi</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedDetail.fotoDokumentasi}
                  alt="Dokumentasi Monitoring"
                  className="w-full max-h-56 object-cover rounded-2xl border border-black/[0.06]"
                />
              </div>
            )}
          </div>
        )}
      </AppleModal>

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

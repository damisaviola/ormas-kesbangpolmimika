'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleConfirmModal,
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { KegiatanOrmasItem, RegisteredOrmas } from '@/types/dashboard';
import { KEGIATAN_CATEGORIES } from '@/lib/validation';
import { compressDocument } from '@/utils/fileCompression';
import {
  MAX_IMAGE_DATAURL_CHARS,
  MAX_PDF_DATAURL_CHARS,
  validateClientUploadFile,
} from '@/lib/uploadLimits';
import { exportToCsv, printReportPdf } from '@/utils/exportUtils';

const STATUS_LABELS: Record<KegiatanOrmasItem['status'], string> = {
  dilaporkan: 'Dilaporkan',
  diterima: 'Diterima',
  perlu_perbaikan: 'Perlu Perbaikan',
};

function isPdfDataUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith('data:application/pdf'));
}

export default function OrmasLaporanKegiatanPage() {
  const [user, setUser] = useState<{
    id?: string;
    nama?: string;
    email?: string;
    ormasId?: string | null;
    ormasNama?: string;
  } | null>(null);
  const [myOrmas, setMyOrmas] = useState<RegisteredOrmas | null>(null);
  const [items, setItems] = useState<KegiatanOrmasItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | KegiatanOrmasItem['status']>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KegiatanOrmasItem | null>(null);
  const [detailItem, setDetailItem] = useState<KegiatanOrmasItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<KegiatanOrmasItem | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isCompressingFile, setIsCompressingFile] = useState(false);
  const [attachmentNote, setAttachmentNote] = useState('');
  const [formError, setFormError] = useState('');

  const createEmptyForm = useCallback(
    (defaultPic = '') => ({
      judulKegiatan: '',
      kategoriKegiatan: KEGIATAN_CATEGORIES[0] as string,
      tanggalKegiatan: new Date().toISOString().slice(0, 10),
      lokasi: '',
      jumlahPeserta: '0',
      penanggungJawab: defaultPic,
      deskripsi: '',
      fotoDokumentasi: '' as string,
    }),
    []
  );

  const [form, setForm] = useState(() => createEmptyForm());

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadOrmasAndKegiatan = useCallback(
    async (activeUser: { id?: string; email?: string; ormasId?: string | null; nama?: string }) => {
      try {
        const params = new URLSearchParams();
        if (activeUser.id) params.set('userId', activeUser.id);
        if (activeUser.email) params.set('email', activeUser.email);

        const [ormasRes, kegRes] = await Promise.all([
          fetch(`/api/ormas?${params.toString()}`, { cache: 'no-store' }),
          fetch(
            `/api/kegiatan${activeUser.ormasId ? `?ormasId=${encodeURIComponent(activeUser.ormasId)}` : ''}`,
            { cache: 'no-store' }
          ),
        ]);

        const [ormasJson, kegJson] = await Promise.all([ormasRes.json(), kegRes.json()]);

        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          const matched =
            ormasJson.data.find((o: RegisteredOrmas) => o.id === activeUser.ormasId) ||
            ormasJson.data[0] ||
            null;
          setMyOrmas(matched);
        }

        if (kegJson.success && Array.isArray(kegJson.data)) {
          setItems(kegJson.data as KegiatanOrmasItem[]);
        }
      } catch (err) {
        console.error('Gagal memuat laporan kegiatan Ormas:', err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    async function init() {
      if (typeof window === 'undefined') return;
      try {
        await Promise.resolve();
        const raw = localStorage.getItem('kesbangpol_user');
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          setUser(parsed);
          await loadOrmasAndKegiatan(parsed);
        } else {
          setIsLoading(false);
        }
      } catch {
        if (active) setIsLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadOrmasAndKegiatan]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setAttachmentNote('');
    setForm(createEmptyForm(myOrmas?.ketuaUmum !== '-' ? myOrmas?.ketuaUmum || user?.nama || '' : user?.nama || ''));
    setIsFormOpen(true);
  };

  const openEditModal = (item: KegiatanOrmasItem) => {
    setEditingItem(item);
    setFormError('');
    setAttachmentNote('');
    setForm({
      judulKegiatan: item.judulKegiatan,
      kategoriKegiatan: item.kategoriKegiatan,
      tanggalKegiatan: item.tanggalKegiatan,
      lokasi: item.lokasi,
      jumlahPeserta: String(item.jumlahPeserta ?? 0),
      penanggungJawab: item.penanggungJawab || '',
      deskripsi: item.deskripsi,
      fotoDokumentasi: item.fotoDokumentasi || '',
    });
    setIsFormOpen(true);
  };

  const handleDokumentasiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError('');
    setAttachmentNote('');

    const validation = validateClientUploadFile(file, 'kegiatan-attachment');
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    setIsCompressingFile(true);
    try {
      const comp = await compressDocument(file, { preset: 'compact' });
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas lampiran.'));
        reader.readAsDataURL(comp.file);
      });
      const maxChars = validation.kind === 'pdf' ? MAX_PDF_DATAURL_CHARS : MAX_IMAGE_DATAURL_CHARS;
      if (dataUrl.length > maxChars) {
        setFormError(
          validation.kind === 'pdf'
            ? 'Ukuran berkas PDF dokumentasi melebihi batas maksimal 2 MB.'
            : 'Ukuran foto sesudah kompresi masih terlalu besar (maks. 800 KB).'
        );
        return;
      }
      setForm((prev) => ({ ...prev, fotoDokumentasi: dataUrl }));
      setAttachmentNote(
        validation.kind === 'image'
          ? `Terkompresi: ${comp.originalSizeFormatted} → ${comp.compressedSizeFormatted}${
              comp.ratio > 0 ? ` (Hemat ${comp.ratio}%)` : ''
            }`
          : `PDF siap dikirim (${comp.originalSizeFormatted})`
      );
    } catch {
      setFormError('Gagal memproses file dokumentasi. Gunakan gambar JPG/PNG/WEBP atau PDF.');
    } finally {
      setIsCompressingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.judulKegiatan.trim() || !form.tanggalKegiatan || !form.lokasi.trim() || !form.deskripsi.trim()) {
      setFormError('Judul kegiatan, tanggal, lokasi, dan ringkasan kegiatan wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      const isEdit = Boolean(editingItem);
      const res = await fetch('/api/kegiatan', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEdit
            ? {
                id: editingItem!.id,
                judulKegiatan: form.judulKegiatan.trim(),
                kategoriKegiatan: form.kategoriKegiatan,
                tanggalKegiatan: form.tanggalKegiatan,
                lokasi: form.lokasi.trim(),
                jumlahPeserta: Number(form.jumlahPeserta || 0),
                penanggungJawab: form.penanggungJawab.trim() || null,
                deskripsi: form.deskripsi.trim(),
                fotoDokumentasi: form.fotoDokumentasi || null,
              }
            : {
                ormasId: myOrmas?.id || user?.ormasId || null,
                namaOrmas: myOrmas?.namaOrmas || user?.ormasNama || null,
                userEmail: user?.email || null,
                judulKegiatan: form.judulKegiatan.trim(),
                kategoriKegiatan: form.kategoriKegiatan,
                tanggalKegiatan: form.tanggalKegiatan,
                lokasi: form.lokasi.trim(),
                jumlahPeserta: Number(form.jumlahPeserta || 0),
                penanggungJawab: form.penanggungJawab.trim() || null,
                deskripsi: form.deskripsi.trim(),
                fotoDokumentasi: form.fotoDokumentasi || null,
              }
        ),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json.message || 'Gagal menyimpan laporan kegiatan.');
        return;
      }

      setIsFormOpen(false);
      setEditingItem(null);
      if (user) {
        await loadOrmasAndKegiatan(user);
      }
      showToast(
        isEdit
          ? 'Laporan kegiatan berhasil diperbarui.'
          : 'Laporan kegiatan berhasil dikirim ke Bakesbangpol.'
      );
    } catch {
      setFormError('Gagal menghubungkan ke server database.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      const res = await fetch(`/api/kegiatan?id=${encodeURIComponent(deletingItem.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setItems((prev) => prev.filter((item) => item.id !== deletingItem.id));
        if (detailItem?.id === deletingItem.id) setDetailItem(null);
        showToast('Laporan kegiatan berhasil dihapus.');
      } else {
        showToast(json.message || 'Gagal menghapus laporan kegiatan.');
      }
    } catch {
      showToast('Gagal menghubungkan ke server.');
    } finally {
      setDeletingItem(null);
    }
  };

  const counts = useMemo(() => {
    const diterima = items.filter((i) => i.status === 'diterima').length;
    const menunggu = items.filter((i) => i.status !== 'diterima').length;
    const totalPeserta = items.reduce((acc, i) => acc + Number(i.jumlahPeserta || 0), 0);
    return {
      total: items.length,
      diterima,
      menunggu,
      totalPeserta,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (kategoriFilter !== 'all' && item.kategoriKegiatan !== kategoriFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.judulKegiatan.toLowerCase().includes(q) ||
        item.kategoriKegiatan.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q) ||
        item.deskripsi.toLowerCase().includes(q) ||
        (item.penanggungJawab || '').toLowerCase().includes(q)
      );
    });
  }, [items, kategoriFilter, statusFilter, searchTerm]);

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Tanggal',
      'Judul Kegiatan',
      'Kategori',
      'Lokasi',
      'Jumlah Peserta',
      'Penanggung Jawab',
      'Status',
      'Ringkasan',
    ];
    const rows = filteredItems.map((item, idx) => [
      idx + 1,
      item.tanggalKegiatan,
      item.judulKegiatan,
      item.kategoriKegiatan,
      item.lokasi,
      item.jumlahPeserta,
      item.penanggungJawab || '-',
      STATUS_LABELS[item.status] || item.status,
      item.deskripsi,
    ]);
    const safeName = (myOrmas?.namaOrmas || 'Ormas').replace(/[^a-zA-Z0-9_-]/g, '_');
    exportToCsv(`Laporan_Kegiatan_${safeName}`, headers, rows);
  };

  const handlePrintPdf = () => {
    const headers = ['Tanggal', 'Judul Kegiatan', 'Kategori', 'Lokasi', 'Peserta', 'Status'];
    const rows = filteredItems.map((item) => [
      item.tanggalKegiatan,
      item.judulKegiatan,
      item.kategoriKegiatan,
      item.lokasi,
      String(item.jumlahPeserta),
      STATUS_LABELS[item.status] || item.status,
    ]);
    printReportPdf({
      title: `LAPORAN KEGIATAN - ${myOrmas?.namaOrmas || 'ORGANISASI'}`,
      subtitle: 'Rekapitulasi Pelaksanaan Kegiatan Organisasi Kemasyarakatan Kabupaten Mimika',
      headers,
      rows,
      keteranganFilter: `Total Kegiatan: ${filteredItems.length}`,
      orientation: 'landscape',
    });
  };

  const hasRegisteredOrmas = Boolean(myOrmas?.id || user?.ormasId);

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Laporan Kegiatan
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Laporkan kegiatan rutin, sosial, rapat, atau program kerja{' '}
            {myOrmas?.namaOrmas ? myOrmas.namaOrmas : 'organisasi Anda'} ke Bakesbangpol Mimika.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {items.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-3.5 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                Cetak PDF
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!hasRegisteredOrmas}
            onClick={openAddModal}
            className="px-4 py-2 rounded-full text-[13px] font-medium bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            + Tambah Laporan Kegiatan
          </button>
        </div>
      </div>

      {!isLoading && !hasRegisteredOrmas && (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Organisasi Belum Terdaftar
            </h2>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
              Daftarkan profil organisasi Anda terlebih dahulu sebelum melaporkan kegiatan.
            </p>
          </div>
          <Link
            href="/dashboard-ormas"
            className="px-4 py-2 rounded-full text-[12.5px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors self-start sm:self-auto"
          >
            Daftarkan Ormas &rarr;
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08]">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Total Kegiatan
          </span>
          <p className="mt-2 text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {counts.total}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B]">Tercatat di sistem</p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08]">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Diterima Kesbangpol
          </span>
          <p className="mt-2 text-[28px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums leading-none">
            {counts.diterima}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B]">Laporan tervalidasi</p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08]">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Menunggu / Perbaikan
          </span>
          <p className="mt-2 text-[28px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tracking-[-0.03em] tabular-nums leading-none">
            {counts.menunggu}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B]">Dalam peninjauan</p>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08]">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
            Total Peserta
          </span>
          <p className="mt-2 text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {counts.totalPeserta}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B]">Akumulasi peserta kegiatan</p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Semua (${items.length})` },
            { id: 'dilaporkan', label: 'Dilaporkan' },
            { id: 'diterima', label: 'Diterima' },
            { id: 'perlu_perbaikan', label: 'Perlu Perbaikan' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | KegiatanOrmasItem['status'])}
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            aria-label="Filter kategori kegiatan"
            className="px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            {KEGIATAN_CATEGORIES.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari judul, lokasi, atau penanggung jawab..."
            className="w-full sm:w-64 px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3] outline-none text-[#1D1D1F] dark:text-white"
          />
        </div>
      </div>

      {/* List / Grid of Activity Reports */}
      {isLoading ? (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-12 text-center text-[13px] text-[#86868B]">
          Memuat laporan kegiatan organisasi...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-10 text-center space-y-3">
          <p className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Belum Ada Laporan Kegiatan
          </p>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto">
            Tambahkan laporan pelaksanaan kegiatan organisasi Anda (bakti sosial, rapat kerja, pelatihan, atau kegiatan masyarakat lainnya).
          </p>
          {hasRegisteredOrmas && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 rounded-full text-[12.5px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors cursor-pointer"
            >
              + Tambah Laporan Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const hasPhoto = Boolean(item.fotoDokumentasi && !isPdfDataUrl(item.fotoDokumentasi));
            const hasPdf = isPdfDataUrl(item.fotoDokumentasi);
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                          {item.kategoriKegiatan}
                        </span>
                        <span className="text-[11px] font-mono text-[#86868B]">
                          {item.tanggalKegiatan}
                        </span>
                      </div>
                      <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                        {item.judulKegiatan}
                      </h2>
                    </div>
                    <TableBadge status={item.status} label={STATUS_LABELS[item.status] || item.status} />
                  </div>

                  {hasPhoto && item.fotoDokumentasi && (
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="w-full h-40 rounded-xl overflow-hidden bg-[#F5F5F7] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] block cursor-pointer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.fotoDokumentasi}
                        alt={item.judulKegiatan}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}

                  {hasPdf && (
                    <div className="px-3 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05] text-[11.5px] font-medium text-[#0071E3] dark:text-[#0A84FF]">
                      Lampiran Dokumen PDF Tersedia
                    </div>
                  )}

                  <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] line-clamp-3 leading-relaxed">
                    {item.deskripsi}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11.5px] pt-1">
                    <div className="p-2.5 rounded-xl bg-[#F5F5F7]/80 dark:bg-white/[0.04]">
                      <span className="text-[#86868B] block">Lokasi</span>
                      <span className="font-medium text-[#1D1D1F] dark:text-white line-clamp-1">
                        {item.lokasi}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F5F5F7]/80 dark:bg-white/[0.04]">
                      <span className="text-[#86868B] block">Peserta &amp; PJ</span>
                      <span className="font-medium text-[#1D1D1F] dark:text-white line-clamp-1">
                        {item.jumlahPeserta} org
                        {item.penanggungJawab ? ` · ${item.penanggungJawab}` : ''}
                      </span>
                    </div>
                  </div>

                  {item.catatanVerifikator && (
                    <div className="p-3 rounded-xl bg-[#FF9F0A]/10 text-[11.5px] text-[#1D1D1F] dark:text-white">
                      <strong className="font-semibold">Tanggapan Bakesbangpol:</strong>{' '}
                      {item.catatanVerifikator}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setDetailItem(item)}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.06] transition-colors cursor-pointer"
                  >
                    Lihat Detail
                  </button>

                  <div className="flex items-center gap-1.5">
                    {item.status !== 'diterima' && (
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="px-3 py-1.5 rounded-full text-[11.5px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 hover:bg-[#0071E3]/15 transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeletingItem(item)}
                      className="px-3 py-1.5 rounded-full text-[11.5px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 transition-colors cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Laporan Kegiatan */}
      <AppleModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Edit Laporan Kegiatan' : 'Tambah Laporan Kegiatan'}
        subtitle={myOrmas?.namaOrmas || 'Laporan kegiatan organisasi kemasyarakatan'}
        maxWidth="lg"
        asForm
        onSubmit={handleSubmit}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving || isCompressingFile}
              className={APPLE_MODAL_BTN_PRIMARY}
            >
              {isSaving
                ? 'Menyimpan...'
                : editingItem
                ? 'Simpan Perubahan'
                : 'Kirim Laporan'}
            </button>
          </>
        }
      >
        {formError && <div className={APPLE_MODAL_ERROR}>{formError}</div>}

        <div>
          <label className={APPLE_MODAL_LABEL}>
            Judul / Nama Kegiatan <span className="text-[#FF3B30]">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Bakti Sosial Pembagian Paket Sembako di Distrik Mimika Baru"
            value={form.judulKegiatan}
            onChange={(e) => setForm({ ...form, judulKegiatan: e.target.value })}
            className={APPLE_MODAL_INPUT}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Kategori Kegiatan <span className="text-[#FF3B30]">*</span>
            </label>
            <select
              value={form.kategoriKegiatan}
              onChange={(e) => setForm({ ...form, kategoriKegiatan: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              {KEGIATAN_CATEGORIES.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>
              Tanggal Pelaksanaan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="date"
              required
              value={form.tanggalKegiatan}
              onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })}
              className={`${APPLE_MODAL_INPUT} dark:[color-scheme:dark]`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <label className={APPLE_MODAL_LABEL}>
              Lokasi Pelaksanaan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Alamat / kampung / gedung pelaksanaan"
              value={form.lokasi}
              onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>Jumlah Peserta</label>
            <input
              type="number"
              min={0}
              max={100000}
              value={form.jumlahPeserta}
              onChange={(e) => setForm({ ...form, jumlahPeserta: e.target.value })}
              className={`${APPLE_MODAL_INPUT} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>Penanggung Jawab / Koordinator</label>
          <input
            type="text"
            placeholder="Nama penanggung jawab kegiatan"
            value={form.penanggungJawab}
            onChange={(e) => setForm({ ...form, penanggungJawab: e.target.value })}
            className={APPLE_MODAL_INPUT}
          />
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>
            Uraian &amp; Hasil Kegiatan <span className="text-[#FF3B30]">*</span>
          </label>
          <textarea
            rows={4}
            required
            placeholder="Jelaskan jalannya kegiatan, tujuan, pihak yang terlibat, dan hasil yang dicapai..."
            value={form.deskripsi}
            onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
            className={`${APPLE_MODAL_INPUT} resize-none`}
          />
        </div>

        <div className="space-y-2">
          <label className={APPLE_MODAL_LABEL}>
            Dokumentasi Kegiatan (Foto maks. 5 MB · PDF maks. 2 MB, Opsional)
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] hover:bg-black/[0.06] text-[12px] font-medium text-[#1D1D1F] dark:text-white cursor-pointer transition-colors">
              <span>
                {isCompressingFile
                  ? 'Mengompresi...'
                  : form.fotoDokumentasi
                  ? 'Ganti Lampiran...'
                  : 'Unggah Foto / PDF...'}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                disabled={isCompressingFile}
                onChange={handleDokumentasiUpload}
                className="hidden"
              />
            </label>
            {form.fotoDokumentasi && (
              <button
                type="button"
                onClick={() => {
                  setForm({ ...form, fotoDokumentasi: '' });
                  setAttachmentNote('');
                }}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium text-[#D70015] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 cursor-pointer"
              >
                Hapus Lampiran
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#86868B] dark:text-[#98989D]">
            {attachmentNote || 'Foto JPG/PNG/WEBP dikompres otomatis ke ~240 KB; dokumen PDF maks. 2 MB.'}
          </p>
          {form.fotoDokumentasi && !isPdfDataUrl(form.fotoDokumentasi) && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={form.fotoDokumentasi}
              alt="Pratinjau dokumentasi"
              className="max-h-36 rounded-xl border border-black/[0.06] dark:border-white/[0.08] object-contain"
            />
          )}
          {isPdfDataUrl(form.fotoDokumentasi) && (
            <p className="text-[11.5px] text-[#1D8A38] dark:text-[#30D158] font-medium">
              Berkas PDF dokumentasi siap dikirim.
            </p>
          )}
        </div>
      </AppleModal>

      {/* Modal Detail Laporan */}
      <AppleModal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.judulKegiatan}
        subtitle={
          detailItem
            ? `${detailItem.kategoriKegiatan} · ${detailItem.tanggalKegiatan}`
            : undefined
        }
        maxWidth="lg"
        footer={
          <button
            type="button"
            onClick={() => setDetailItem(null)}
            className={APPLE_MODAL_BTN_SECONDARY}
          >
            Tutup
          </button>
        }
      >
        {detailItem && (
          <div className="space-y-4 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[#86868B]">Status Peninjauan</span>
              <TableBadge
                status={detailItem.status}
                label={STATUS_LABELS[detailItem.status] || detailItem.status}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
                <span className="text-[11px] text-[#86868B] block">Lokasi Pelaksanaan</span>
                <p className="font-medium text-[#1D1D1F] dark:text-white mt-0.5">{detailItem.lokasi}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
                <span className="text-[11px] text-[#86868B] block">Jumlah Peserta &amp; PJ</span>
                <p className="font-medium text-[#1D1D1F] dark:text-white mt-0.5">
                  {detailItem.jumlahPeserta} peserta
                  {detailItem.penanggungJawab ? ` · ${detailItem.penanggungJawab}` : ''}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05] space-y-1">
              <span className="text-[11px] font-medium text-[#86868B] block">
                Uraian &amp; Hasil Kegiatan
              </span>
              <p className="text-[#1D1D1F] dark:text-white whitespace-pre-line leading-relaxed">
                {detailItem.deskripsi}
              </p>
            </div>

            {detailItem.fotoDokumentasi && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#86868B] block">
                  Dokumentasi Kegiatan
                </span>
                {isPdfDataUrl(detailItem.fotoDokumentasi) ? (
                  <iframe
                    src={detailItem.fotoDokumentasi}
                    title={detailItem.judulKegiatan}
                    className="w-full h-72 rounded-xl border border-black/[0.08] bg-white"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={detailItem.fotoDokumentasi}
                    alt={detailItem.judulKegiatan}
                    className="max-h-72 w-auto rounded-xl border border-black/[0.08] object-contain"
                  />
                )}
              </div>
            )}

            {detailItem.catatanVerifikator && (
              <div className="p-3.5 rounded-xl bg-[#FF9F0A]/12 text-[12.5px]">
                <strong className="font-semibold block mb-0.5">Catatan Petugas Bakesbangpol:</strong>
                <p>{detailItem.catatanVerifikator}</p>
              </div>
            )}
          </div>
        )}
      </AppleModal>

      {/* Modal Konfirmasi Hapus */}
      <AppleConfirmModal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Laporan Kegiatan?"
        description={
          deletingItem
            ? `Apakah Anda yakin ingin menghapus laporan "${deletingItem.judulKegiatan}"?`
            : ''
        }
        confirmLabel="Hapus Laporan"
        cancelLabel="Batal"
        tone="danger"
      />

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
